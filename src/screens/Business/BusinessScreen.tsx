import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Button, ProgressBar, Text} from '../../components/atoms';
import {Band, Card, ChipRow, FormField, Row, Section, Stat, StatRow} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {businessActions} from '../../features/business/slice';
import {addOffer, openShop, refreshShop, removeOffer} from '../../features/business/thunks';
import {notify} from '../../features/notifications/thunks';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {space} from '../../theme';
import {copy} from '../../utils/clipboard';
import {inr} from '../../utils/format';
import {APP_SETTINGS} from '../../data/catalog';
import {env} from '../../services/env';
import {demoValue} from '../../utils/demo';
import {RULES} from '../../utils/rules';
import {isUpiId, messages} from '../../utils/validators';

export const BusinessScreen = ({navigation}: ScreenProps<'Business'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const {shop, status, error} = useAppSelector(s => s.business);
  useEffect(() => {dispatch(refreshShop());}, [dispatch]);
  const [step, setStep] = useState(1);
  const [d, setD] = useState({name: '', cat: APP_SETTINGS.businessCategories[0], city: '', prod: '', price: demoValue('499'), disc: 10, upi: ''});
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [extra, setExtra] = useState({prod: '', price: demoValue('299')});
  const set = (patch: Partial<typeof d>) => {setD({...d, ...patch}); setProblem(null);};
  const next = () => {
    if (step === 1 && !d.name.trim()) {setProblem('name'); return;}
    if (step === 2 && !d.prod.trim()) {setProblem('prod'); return;}
    if (step === 2 && !(Number(d.price) > 0)) {setProblem('price'); return;}
    if (step === 3 && !isUpiId(d.upi)) {setProblem(messages.shopUpi); return;}
    setStep(step + 1);
  };
  const publish = async () => {
    const res = await dispatch(openShop({...d, price: Number(d.price)}));
    if (openShop.fulfilled.match(res) && env.useMock) {
      // Only the built-in demo makes up traffic. With the server the numbers are real.
      setTimeout(() => {
        dispatch(businessActions.sampleTraffic());
        dispatch(notify({cat: 'payments', title: 'New order!', body: `A customer bought ${d.prod}.`, link: {screen: 'Business'}}));
      }, 7000);
    }
  };
  if (shop) {
    return (
      <ScreenLayout title={shop.name} onBack={() => navigation.goBack()}>
        <Band g="emerald" eyebrow={[shop.cat, shop.city].filter(Boolean).join(' · ')} title="Your shop is live" text={shop.link ?? APP_SETTINGS.links.shopBase} />
        <Button variant="ghost" label="Copy shop link" onPress={() => {copy(shop.link ?? APP_SETTINGS.links.shopBase); toast('Shop link copied');}} />
        <StatRow><Stat label="Views" value={String(shop.views)} /><Stat label="Orders" value={String(shop.orders)} /><Stat label="Earnings" value={inr(shop.earn)} tone="good" /></StatRow>
        <Section title="Offers">
          <Card>{shop.offers.map(o => (
            <View key={o.id ?? o.prod}>
              <Row label={o.prod} value={`${inr(o.price)} · ${o.disc}% off`} />
              {o.id ? <Button small variant="link" label="Remove" onPress={() => dispatch(removeOffer(o.id as string))} /> : null}
            </View>
          ))}</Card>
          {adding ? (
            <Card>
              <FormField label="Product" value={extra.prod} onChangeText={prod => setExtra({...extra, prod})} />
              <FormField label="Price" keyboardType="number-pad" value={extra.price} onChangeText={price => setExtra({...extra, price})} />
              <Button label="Publish" onPress={() => {
                if (!extra.prod.trim() || !(Number(extra.price) > 0)) {toast('Enter a product and its price'); return;}
                dispatch(addOffer({prod: extra.prod.trim(), price: Number(extra.price)}));
                setAdding(false); setExtra({prod: '', price: demoValue('299')});
              }} />
            </Card>
          ) : <Button label="Add offer" icon="plus" onPress={() => setAdding(true)} />}
        </Section>
        <Button variant="ghost" label="Invite customers" onPress={() => navigation.navigate('ReferSheet')} />
      </ScreenLayout>
    );
  }
  const price = Number(d.price) || 0;
  const offerPrice = Math.round(price * (1 - d.disc / 100));
  return (
    <ScreenLayout title="Start my business" onBack={() => (step > 1 ? setStep(step - 1) : navigation.goBack())}>
      <ProgressBar pct={step * 25} tone="copper" />
      <Text variant="small" color="muted">STEP {step} OF 4</Text>
      {step === 1 ? (
        <>
          <FormField label="Business name" placeholder="e.g. Sharma Kirana" value={d.name} onChangeText={name => set({name})} error={problem === 'name' ? ' ' : null} />
          <ChipRow scroll={false} options={APP_SETTINGS.businessCategories} value={d.cat} onChange={cat => set({cat})} />
          <FormField label="City" value={d.city} onChangeText={city => set({city})} />
        </>
      ) : step === 2 ? (
        <>
          <FormField label="Product" value={d.prod} onChangeText={prod => set({prod})} error={problem === 'prod' ? ' ' : null} />
          <FormField label="Price" keyboardType="number-pad" value={d.price} error={problem === 'price' ? messages.amount : null} onChangeText={v => set({price: v.replace(/\D/g, '')})} />
          <Card>
            <Row label="Discount" value={`${d.disc}%`} />
            <View style={styles.between}><Button small variant="ghost" label="−5%" onPress={() => set({disc: Math.max(0, d.disc - 5)})} /><Button small variant="ghost" label="+5%" onPress={() => set({disc: Math.min(40, d.disc + 5)})} /></View>
            <Row label="Customer pays" value={inr(offerPrice)} /><Row label="Customer Coins" value={String(Math.round((offerPrice * RULES.upiMerchantPct) / 100))} />
          </Card>
        </>
      ) : step === 3 ? (
        <FormField label="UPI ID" autoCapitalize="none" value={d.upi} onChangeText={upi => set({upi})} error={problem} />
      ) : (
        <>
          <Card><Row label="Business" value={d.name} /><Row label="Category" value={d.cat} /><Row label="Product" value={d.prod} /><Row label="Price" value={inr(offerPrice)} /><Row label="UPI ID" value={d.upi} /></Card>
          {error ? <Text color="bad">{error}</Text> : null}
        </>
      )}
      <View style={styles.actions}>
        {step < 4 ? <Button label="Next" onPress={next} /> : <Button label="PUBLISH MY OFFER" loading={status === 'loading'} onPress={publish} />}
        {step > 1 ? <Button variant="ghost" label="Back" onPress={() => setStep(step - 1)} /> : null}
      </View>
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({between: {flexDirection: 'row', justifyContent: 'space-between'}, actions: {gap: space.sm}});
