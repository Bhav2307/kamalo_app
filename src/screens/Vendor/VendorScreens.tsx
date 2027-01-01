import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Button, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, FormField, ListItem, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {APP_SETTINGS} from '../../data/catalog';
import {findVendors, getMyVendor, getVendor} from '../../features/vendor/api';
import type {Vendor} from '../../features/vendor/types';
import type {ScreenProps} from '../../navigation/types';
import {inr} from '../../utils/format';
import {messages} from '../../utils/validators';

const ALL = 'All';
const place = (v: Vendor) => [v.category, v.city, v.state].filter(Boolean).join(' · ');

export const VendorsScreen = ({navigation}: ScreenProps<'Vendors'>) => {
  const [city, setCity] = useState('');
  const [category, setCategory] = useState(ALL);
  /** Shops can have categories that the app's own list lacks. They come first, because shops are known to use them. */
  const [used, setUsed] = useState<string[]>([]);
  const [list, setList] = useState<Vendor[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The server refuses a payment to the user's own shop. */
  const [own, setOwn] = useState<string | null>(null);
  useEffect(() => {getMyVendor().then(v => setOwn(v?.id ?? null)).catch(() => {/* the server still refuses it */});}, []);
  /** Two searches can overlap. Only the last one counts. */
  const latest = useRef(0);
  const search = useCallback(async (inCity: string, of: string) => {
    const mine = ++latest.current;
    setList(null);
    setError(null);
    try {
      const found = await findVendors(inCity, of === ALL ? '' : of);
      if (mine !== latest.current) {return;}
      setList(found);
      setUsed(old => [...new Set([...old, ...found.map(v => v.category).filter(Boolean)])]);
    } catch (e) {if (mine === latest.current) {setError((e as Error).message);}}
  }, []);
  useEffect(() => {search('', ALL);}, [search]);
  return (
    <ScreenLayout title="KAMALO shops" onBack={() => navigation.goBack()}>
      <FormField label="City" value={city} onChangeText={setCity} returnKeyType="search" onSubmitEditing={() => search(city, category)} />
      <ChipRow options={[...new Set([ALL, ...used, ...APP_SETTINGS.businessCategories])]} value={category} onChange={v => {setCategory(v); search(city, v);}} />
      <Button label="Search" icon="search" onPress={() => search(city, category)} />
      {error ? <ErrorState title="Couldn't load shops" text={error} onRetry={() => search(city, category)} />
        : !list ? <Skeleton height={120} />
        : list.length ? <Card>{list.map(v => <ListItem key={v.id} icon="store" tone="lime" title={v.name} sub={v.id === own ? `Your shop · ${place(v)}` : place(v)} onPress={v.id === own ? undefined : () => navigation.navigate('VendorPay', {id: v.id, name: v.name})} />)}</Card>
        : <EmptyState text="No shops found." />}
    </ScreenLayout>
  );
};

/** The shop's page and the amount. A scanned code already says who is paid, so the page is not needed for it. */
export const VendorPayScreen = ({navigation, route}: ScreenProps<'VendorPay'>) => {
  const {id, name, scanned, phone, amount: fixed} = route.params;
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [amount, setAmount] = useState(fixed ? String(fixed) : '');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (scanned) {return;}
    let open = true;
    getVendor(id).then(v => {if (open) {setVendor(v);}}).catch(() => {/* the name and the payment work without it */});
    return () => {open = false;};
  }, [id, scanned]);
  const value = Number(amount) || 0;
  const pay = () => {
    if (!(value >= 1)) {setError(messages.amount); return;}
    navigation.navigate('Payment', {request: {kind: 'merchant', title: name, brand: null, amount: value, coins: 0,
      server: scanned ? {purpose: 'vendor_qr', payee_id: id, amount: value} : {purpose: 'vendor', vendor: id, amount: value}}});
  };
  return (
    <ScreenLayout title="Pay shop" onBack={() => navigation.goBack()}>
      <Card>
        <Text raw variant="h3">{name}</Text>
        {phone ? <Text color="muted">{phone}</Text> : null}
        {vendor ? <Text color="muted">{place(vendor)}</Text> : null}
        {vendor?.description ? <Text raw>{vendor.description}</Text> : null}
        {vendor?.delivery ? <Text color="muted">Delivers to you</Text> : null}
      </Card>
      {vendor?.paused ? <Text color="bad">{messages.vendorClosed}</Text> : (
        <>
          <FormField label="Amount" keyboardType="number-pad" editable={!fixed} value={amount} error={error} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setError(null);}} />
          <Text variant="small" color="muted">Your discount and Coins are shown before you pay.</Text>
          <Button label={value ? `PAY ${inr(value)}` : 'PAY'} onPress={pay} />
        </>
      )}
    </ScreenLayout>
  );
};
