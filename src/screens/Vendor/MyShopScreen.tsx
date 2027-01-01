import React, {useCallback, useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Button, QrCode, Text} from '../../components/atoms';
import {Band, Card, ChipRow, ErrorState, FormField, Row, Section, Skeleton, Stat, StatRow} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {APP_SETTINGS} from '../../data/catalog';
import {cityName, getMyVendor, getVendorQr, registerVendor, sendVendorKyc, withdrawFromVendor} from '../../features/vendor/api';
import type {MyVendor} from '../../features/vendor/types';
import {useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {ApiError, isUnclear} from '../../services/apiClient';
import {size, space} from '../../theme';
import {fmtDate, money} from '../../utils/format';
import {isAadhaarEnd, isCommission, isGstin, isPan, messages, referralCode} from '../../utils/validators';

type Problems<T> = Partial<Record<keyof T, string>>;
/** The server has a shop, or its approval, that this phone did not know of. */
const isKnown = (e: unknown) => e instanceof ApiError && e.status === 409;

const RegisterForm = ({onDone}: {onDone: () => Promise<void>}) => {
  const owner = useAppSelector(s => s.auth.name);
  const [d, setD] = useState({name: '', owner, category: APP_SETTINGS.businessCategories[0] ?? '', city: '', state: '', address: '', commission: '', referral: ''});
  const [wrong, setWrong] = useState<Problems<typeof d>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof d>) => {setD({...d, ...patch}); setWrong({}); setError(null);};
  const submit = async () => {
    const problems: Problems<typeof d> = {
      ...(d.name.trim() ? {} : {name: messages.businessName}), ...(d.owner.trim() ? {} : {owner: messages.ownerName}),
      ...(d.city.trim() ? {} : {city: messages.city}), ...(isCommission(d.commission) ? {} : {commission: messages.commission}),
    };
    setWrong(problems);
    if (Object.keys(problems).length) {return;}
    const [state, address, code] = [d.state.trim(), d.address.trim(), referralCode(d.referral)];
    setBusy(true);
    setError(null);
    try {
      await registerVendor({name: d.name.trim(), owner_name: d.owner.trim(), category: d.category, city: cityName(d.city), discount_pct: Number(d.commission),
        ...(state ? {state} : {}), ...(address ? {address} : {}), ...(code ? {referral_code: code} : {})});
      await onDone();
    } catch (e) {
      setError((e as Error).message);
      if (isKnown(e)) {await onDone();}
    }
    setBusy(false);
  };
  return (
    <>
      <Text color="muted">Customers find your shop in KAMALO and pay you there.</Text>
      <FormField label="Business name" placeholder="e.g. Sharma Kirana" value={d.name} onChangeText={name => set({name})} error={wrong.name} />
      <FormField label="Owner name" value={d.owner} onChangeText={v => set({owner: v})} error={wrong.owner} />
      <ChipRow scroll={false} options={APP_SETTINGS.businessCategories} value={d.category} onChange={category => set({category})} />
      <FormField label="City" value={d.city} onChangeText={city => set({city})} error={wrong.city} />
      <FormField label="State (optional)" value={d.state} onChangeText={state => set({state})} />
      <FormField label="Shop address (optional)" value={d.address} onChangeText={address => set({address})} />
      <FormField label="Commission (%)" keyboardType="decimal-pad" maxLength={6} value={d.commission} onChangeText={v => set({commission: v.replace(/[^\d.]/g, '')})} error={wrong.commission} />
      <Text variant="small" color="muted">The part of each payment that your shop pays KAMALO.</Text>
      <FormField label="Referral code (optional)" placeholder="Enter the code or paste the link" autoCapitalize="characters" autoCorrect={false} value={d.referral} onChangeText={referral => set({referral})} />
      {error ? <Text color="bad">{error}</Text> : null}
      <Button label="Register my shop" loading={busy} onPress={submit} />
    </>
  );
};

const KycForm = ({onDone}: {onDone: () => Promise<void>}) => {
  const [d, setD] = useState({pan: '', aadhaar: '', gstin: ''});
  const [wrong, setWrong] = useState<Problems<typeof d>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof d>) => {setD({...d, ...patch}); setWrong({}); setError(null);};
  const submit = async () => {
    const [pan, gstin] = [d.pan.trim().toUpperCase(), d.gstin.trim().toUpperCase()];
    const problems: Problems<typeof d> = {
      ...(isPan(pan) ? {} : {pan: messages.pan}), ...(isAadhaarEnd(d.aadhaar) ? {} : {aadhaar: messages.aadhaarEnd}), ...(!gstin || isGstin(gstin) ? {} : {gstin: messages.gstin}),
    };
    setWrong(problems);
    if (Object.keys(problems).length) {return;}
    setBusy(true);
    setError(null);
    try {
      await sendVendorKyc({pan, aadhaar_last4: d.aadhaar, ...(gstin ? {gstin} : {})});
      await onDone();
    } catch (e) {
      setError((e as Error).message);
      if (isKnown(e)) {await onDone();}
    }
    setBusy(false);
  };
  return (
    <>
      <FormField label="PAN" autoCapitalize="characters" autoCorrect={false} maxLength={10} value={d.pan} onChangeText={pan => set({pan})} error={wrong.pan} />
      <FormField label="Last 4 digits of Aadhaar" keyboardType="number-pad" maxLength={4} value={d.aadhaar} onChangeText={v => set({aadhaar: v.replace(/\D/g, '')})} error={wrong.aadhaar} />
      <FormField label="GSTIN (optional)" autoCapitalize="characters" autoCorrect={false} maxLength={15} value={d.gstin} onChangeText={gstin => set({gstin})} error={wrong.gstin} />
      {error ? <Text color="bad">{error}</Text> : null}
      <Button label="Send for approval" loading={busy} onPress={submit} />
    </>
  );
};

const ShopQr = ({name}: {name: string}) => {
  const [code, setCode] = useState<{qr: string; active: boolean} | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {setCode(await getVendorQr());} catch (e) {setError((e as Error).message);}
  }, []);
  useEffect(() => {load();}, [load]);
  return (
    <Card>
      <Text variant="title">Your shop QR</Text>
      {error ? <><Text color="bad">{error}</Text><Button variant="ghost" label="Try again" onPress={load} /></> : !code ? <Skeleton height={size.qrFrame} /> : (
        <View style={styles.qr}>
          <QrCode text={code.qr} label="Your shop QR" />
          <Text raw variant="bodyBold">{name}</Text>
          <Text color={code.active ? 'muted' : 'bad'} center>{code.active ? 'Customers scan this in KAMALO to pay you.' : 'This QR cannot take payments right now.'}</Text>
        </View>
      )}
    </Card>
  );
};

const WITHDRAWAL: Record<string, string> = {requested: 'Requested', kyc_required: 'Waiting for KYC approval', awaiting_checker: 'Being checked', approved: 'Approved', paid: 'Paid', rejected: 'Rejected'};
const Withdraw = ({shop, reload}: {shop: MyVendor; reload: () => Promise<void>}) => {
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const value = /^\d+(\.\d{1,2})?$/.test(amount) ? Number(amount) : 0;
  const submit = async () => {
    if (!(value > 0)) {setError(messages.amount); return;}
    setBusy(true);
    setError(null);
    try {
      await withdrawFromVendor(value);
      setAmount('');
      toast('Withdrawal requested');
    } catch (e) {
      // The money may have left the balance, and sending it again would take it twice.
      if (isUnclear(e)) {setAmount('');}
      setError(isUnclear(e) ? messages.withdrawUnknown : (e as Error).message);
    }
    await reload();
    setBusy(false);
  };
  return (
    <>
      {shop.balance > 0 ? (
        <Card>
          <Text variant="title">Withdraw to your bank</Text>
          <Text color="muted">Your bank account is added in the vendor panel. TDS is taken off the amount.</Text>
          <FormField label="Amount to withdraw" keyboardType="decimal-pad" value={amount} error={error} onChangeText={v => {setAmount(v.replace(/[^\d.]/g, '')); setError(null);}} />
          <Button label={value ? `Withdraw ${money(value)}` : 'Withdraw'} loading={busy} onPress={submit} />
        </Card>
      ) : error ? <Text color="bad">{error}</Text> : null}
      {shop.withdrawals.length ? (
        <Section title="Withdrawals">{shop.withdrawals.map(w => (
          <Card key={w.id}>
            <Row label="Date" value={fmtDate(Date.parse(w.at))} /><Row label="Amount" value={money(w.amount)} />
            {w.status === 'rejected' ? null : <><Row label="TDS" value={`-${money(w.tds)}`} /><Row label="You get" value={money(w.amount - w.tds)} tone="good" /></>}
            <Row label="Status" value={WITHDRAWAL[w.status] ?? w.status} tone={w.status === 'rejected' ? 'bad' : 'text'} />
            {w.utr ? <Row label="Reference" value={w.utr} /> : null}
            {w.status === 'rejected' ? <><Text color="bad">{w.reason}</Text><Text variant="small" color="muted">The amount went back to your balance.</Text></> : null}
          </Card>
        ))}</Section>
      ) : null}
    </>
  );
};

const KYC_TITLE = {not_started: 'Verify your shop', submitted: 'Waiting for approval', rejected: 'Verification was rejected', verified: ''} as const;
const Shop = ({shop, reload}: {shop: MyVendor; reload: () => Promise<void>}) => (
  <>
    <Band g="emerald" eyebrow={[shop.category, shop.city].filter(Boolean).join(' · ')} title={shop.name}
      text={shop.paused ? 'Your shop is paused' : shop.kyc === 'verified' ? 'Your shop can take payments' : 'Your shop cannot take payments yet'} />
    {shop.kyc === 'verified' ? null : (
      <Card>
        <Text variant="title">{KYC_TITLE[shop.kyc]}</Text>
        {shop.kyc === 'rejected' && shop.kycNote ? <Text color="bad">{shop.kycNote}</Text> : null}
        <Text color="muted">{shop.kyc === 'submitted' ? 'We are checking your details. Customers can pay you once they are approved.' : 'Customers can find and pay your shop once your details are approved.'}</Text>
        {shop.kyc === 'submitted' ? <Button variant="ghost" label="Check again" onPress={reload} /> : <KycForm onDone={reload} />}
      </Card>
    )}
    {shop.kyc === 'verified' ? <ShopQr name={shop.name} /> : null}
    <StatRow><Stat label="Balance" value={money(shop.balance)} tone="good" /><Stat label="Commission" value={`${shop.commissionPct}%`} /></StatRow>
    <Withdraw shop={shop} reload={reload} />
    {shop.settlements.length ? (
      <Section title="Settlements">{shop.settlements.map(s => (
        <Card key={s.id}>
          <Row label="Date" value={fmtDate(Date.parse(s.at))} /><Row label="Payments" value={money(s.gross)} /><Row label={s.extraGst === null ? 'Commission with GST' : 'Commission'} value={`-${money(s.commission)}`} />
          {s.extraGst ? <Row label="GST" value={`-${money(s.extraGst)}`} /> : null}
          <Row label="You get" value={money(s.net)} tone="good" /><Row label="Status" value={s.status} />
        </Card>
      ))}</Section>
    ) : null}
  </>
);

/** The shop that customers pay through KAMALO. "Start my business" is a separate, older page that takes no payments. */
export const MyShopScreen = ({navigation}: ScreenProps<'MyShop'>) => {
  /** Undefined until the server has answered, null without a shop. */
  const [shop, setShop] = useState<MyVendor | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {setShop(await getMyVendor());} catch (e) {setError((e as Error).message);}
  }, []);
  // An admin approves the shop, so it is asked for again on every return to the screen.
  useFocusEffect(useCallback(() => {load();}, [load]));
  return (
    <ScreenLayout title={shop === null ? 'Register your shop' : 'My KAMALO shop'} onBack={() => navigation.goBack()}>
      {error ? <ErrorState title="Couldn't load your shop" text={error} onRetry={load} /> : null}
      {shop ? <Shop shop={shop} reload={load} /> : shop === null ? <RegisterForm onDone={load} /> : error ? null : <Skeleton height={size.qrFrame} />}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({qr: {alignItems: 'center', gap: space.sm}});
