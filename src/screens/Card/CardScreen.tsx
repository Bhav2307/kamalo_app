import React, {useCallback, useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Button, Gradient, Text, Toggle} from '../../components/atoms';
import {Band, Card, ChipRow, EmptyState, ErrorState, FormField, ListItem, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {getCardBalance, getLoads} from '../../features/card/api';
import {physicalStatus, selectCard, selectPhysical} from '../../features/card/selectors';
import {changeCard, getPrepaidCard, loadCard, LoadResult, loadPrepaid, registerCard} from '../../features/card/thunks';
import type {CardLoad} from '../../features/card/types';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {radius, size, space} from '../../theme';
import {fmtDateTime, inr, money} from '../../utils/format';
import {hasFullName, isEmail, isPinCode, messages, sendMoneyError} from '../../utils/validators';

const STATUS_NOTE: Record<string, string> = {
  LOCKED: 'Your card is locked. No payments will go through until you unlock it.',
  BLOCKED: 'This card is blocked for good and cannot be used again.',
};

/** Asked again on every return to the screen, because a load or a payment can have changed it. */
const CardBalance = () => {
  const [total, setTotal] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {setTotal(await getCardBalance());} catch {setFailed(true);}
  }, []);
  useFocusEffect(useCallback(() => {load();}, [load]));
  if (failed) {return <ListItem icon="money" title="Card balance" sub="Could not load it. Tap to try again." onPress={load} />;}
  return <ListItem icon="money" title="Card balance" right={<Text variant="title">{total === null ? '…' : money(total)}</Text>} />;
};

/** What the server says about the user's card decides which part is shown. */
export const CardScreen = ({navigation}: ScreenProps<'Card'>) => {
  const dispatch = useAppDispatch();
  const kyc = useAppSelector(s => s.auth.kyc);
  const name = useAppSelector(s => s.auth.name);
  const {home, pendingLoad} = useAppSelector(selectCard);
  const physical = useAppSelector(selectPhysical);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    if (kyc === 'none') {return;}
    setError(null);
    const res = await dispatch(loadPrepaid());
    if (loadPrepaid.rejected.match(res)) {setError(res.error.message ?? messages.unknown);}
  }, [dispatch, kyc]);
  useFocusEffect(useCallback(() => {refresh();}, [refresh]));
  const getCard = async () => {
    setBusy(true);
    setError(null);
    const res = await dispatch(getPrepaidCard());
    setBusy(false);
    if (getPrepaidCard.rejected.match(res)) {setError(res.error.message ?? messages.unknown);}
  };
  const toast = useToast();
  const toggleLock = async () => {
    const action = home?.card?.status === 'LOCKED' ? 'unlock' : 'lock';
    setBusy(true);
    setError(null);
    const res = await dispatch(changeCard(action));
    setBusy(false);
    if (changeCard.rejected.match(res)) {setError(res.error.message ?? messages.unknown); return;}
    toast(action === 'lock' ? 'Card locked. No payments will go through.' : 'Card unlocked');
  };
  const card = home?.card;
  const usable = card?.status === 'ACTIVE' || card?.status === 'LOCKED';
  return (
    <ScreenLayout title="KAMALO Prepaid Card" onBack={() => navigation.goBack()}>
      {kyc === 'none' ? (
        <Card><Text variant="h3" center>Complete KYC</Text><Text color="muted" center>Verify your PAN to register for the KAMALO Prepaid Card.</Text><Button label="Complete KYC" onPress={() => navigation.navigate('Kyc')} /></Card>
      ) : !home ? (
        error ? <ErrorState title="Could not load your card" text={error} onRetry={refresh} /> : <Skeleton height={size.hero} />
      ) : (
        <>
          {error ? <Text color="bad">{error}</Text> : null}
          {!home.registered ? (
            <>
              <Band g="night" eyebrow="Prepaid card" title="Everyday payments from your wallet" text="Register once with our card partner Zokudo." />
              <Button label="Register" onPress={() => navigation.navigate('CardRegister')} />
            </>
          ) : !card ? (
            <>
              <Band g="night" eyebrow="You are registered" title="Get your prepaid card" text="Your card is one tap away." />
              <Button label="Get card" loading={busy} onPress={getCard} />
            </>
          ) : (
            <>
              <Gradient name={card.status === 'ACTIVE' ? 'night' : 'silver'} decorated style={styles.plastic}>
                <View style={styles.between}><Text variant="title" color="white">KAMALO Prepaid</Text><Text color="white">{card.status}</Text></View>
                <Text variant="h3" color="white">•••• •••• •••• {card.last4}</Text>
                <Text color="white">{name || 'KAMALO USER'}</Text>
              </Gradient>
              {card.status === 'BLOCKED' ? <Text variant="h3" color="bad">Card blocked</Text> : null}
              {STATUS_NOTE[card.status] ? <Text color="muted">{STATUS_NOTE[card.status]}</Text> : null}
              {usable ? <CardBalance /> : null}
              {card.status === 'LOCKED' ? <Button label="Unlock card" icon="snow" loading={busy} onPress={toggleLock} /> : null}
              {pendingLoad && card.status !== 'BLOCKED' ? <Card><ListItem icon="clock" tone="amber" title={`Confirming ${inr(pendingLoad.amount)}`} sub="Tap to check this load" onPress={() => navigation.navigate('CardLoad')} /></Card> : null}
              {card.status === 'ACTIVE' && !pendingLoad ? <Button label="Add money" icon="plus" onPress={() => navigation.navigate('CardLoad')} /> : null}
              {usable && kyc === 'min' ? <Card><ListItem icon="shield" tone="good" title="Complete full KYC" sub="Removes the monthly limit on card loads and opens UPI and the physical card" onPress={() => navigation.navigate('Kyc')} /></Card> : null}
              {usable ? (
                <Card>
                  <ListItem icon="card" tone="amber" title="View card details" sub="Number, expiry and CVV" onPress={() => navigation.navigate('CardDetails')} />
                  {kyc === 'full' && card.status === 'ACTIVE' ? <ListItem icon="bolt" tone="lime" title="Pay by UPI" sub="Opens the Zokudo app" onPress={() => navigation.navigate('CardUpi')} /> : null}
                  {physical ? <ListItem icon="card" tone="copper" title="Physical card" sub={physicalStatus(physical)} onPress={() => navigation.navigate('CardPhysical')} />
                    : kyc === 'full' && card.status === 'ACTIVE' ? <ListItem icon="card" tone="copper" title="Order a physical card" sub="Delivered to your address" onPress={() => navigation.navigate('CardPhysical')} /> : null}
                  <ListItem icon="receipt" tone="teal" title="Card transactions" onPress={() => navigation.navigate('CardTransactions')} />
                  <ListItem icon="clock" tone="violet" title="Load history" onPress={() => navigation.navigate('CardLoads')} />
                  {card.status === 'ACTIVE' ? <ListItem icon="shield" tone="lime" title="Set card PIN" onPress={() => navigation.navigate('CardPin')} /> : null}
                  {card.status === 'ACTIVE' ? <ListItem icon="snow" tone="sky" title="Lock card" sub="Stop all payments. You can unlock it at any time." onPress={busy ? undefined : toggleLock} /> : null}
                  <ListItem icon="close" tone="rose" title="Block card" sub="For a lost or stolen card. This is permanent." onPress={() => navigation.navigate('CardBlock')} />
                </Card>
              ) : null}
            </>
          )}
        </>
      )}
    </ScreenLayout>
  );
};

const TITLES = ['Mr', 'Mrs'] as const;
const GENDERS = {Male: 'M', Female: 'F'} as const;
type Fields = 'email' | 'address1' | 'address2' | 'city' | 'state' | 'zip_code';
const ADDRESS: [Fields, string][] = [['address1', 'Address line 1'], ['address2', 'Address line 2'], ['city', 'City'], ['state', 'State'], ['zip_code', 'PIN code']];

export const CardRegisterScreen = ({navigation}: ScreenProps<'CardRegister'>) => {
  const dispatch = useAppDispatch();
  const {name, email} = useAppSelector(s => s.auth);
  const [form, setForm] = useState<Record<Fields, string>>({email, address1: '', address2: '', city: '', state: '', zip_code: ''});
  const [title, setTitle] = useState('');
  const [gender, setGender] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const set = (key: Fields) => (v: string) => {setForm(f => ({...f, [key]: key === 'zip_code' ? v.replace(/\D/g, '') : v})); setErrors({});};
  const submit = async () => {
    const f = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as Record<Fields, string>;
    const found: Partial<Record<string, string>> = {};
    if (!isEmail(f.email)) {found.email = messages.email;}
    ADDRESS.forEach(([key, label]) => {if (!f[key]) {found[key] = `Enter: ${label}`;}});
    if (f.zip_code && !isPinCode(f.zip_code)) {found.zip_code = messages.pinCode;}
    if (!title || !gender) {found.form = messages.titleGender;} else if (!consent) {found.form = messages.consent;}
    setErrors(found);
    if (Object.keys(found).length) {return;}
    setBusy(true);
    const res = await dispatch(registerCard({title: title as 'Mr' | 'Mrs', gender: GENDERS[gender as keyof typeof GENDERS], ...f}));
    setBusy(false);
    // Registered already is as good as registered: the card screen shows what comes next.
    if (registerCard.fulfilled.match(res) || res.payload?.known) {navigation.goBack(); return;}
    const {field, message = messages.unknown} = res.payload ?? {};
    setErrors({[field && field in form ? field : 'form']: message});
  };
  return (
    <ScreenLayout title="Register for the card" onBack={() => navigation.goBack()}>
      {!hasFullName(name) ? (
        <Card>
          <Text variant="bodyBold">Add your full name first</Text>
          <Text color="muted">The card needs a first and a last name in your profile.</Text>
          <Button small label="Update name" onPress={() => navigation.navigate('PersonalDetails')} />
        </Card>
      ) : (
        <>
          <Text color="muted">Name on the card: {name}</Text>
          <ChipRow options={[...TITLES]} value={title} onChange={v => {setTitle(v); setErrors({});}} />
          <ChipRow options={Object.keys(GENDERS)} value={gender} onChange={v => {setGender(v); setErrors({});}} />
          <FormField label="Email" keyboardType="email-address" autoCapitalize="none" value={form.email} error={errors.email} onChangeText={set('email')} />
          {ADDRESS.map(([key, label]) => (
            <FormField key={key} label={label} value={form[key]} error={errors[key]} onChangeText={set(key)} {...(key === 'zip_code' ? {keyboardType: 'number-pad' as const, maxLength: 6} : {})} />
          ))}
          <ListItem title="I agree to share my details and PAN with Zokudo" sub="Zokudo issues the card and needs them to register you."
            right={<Toggle label="Zokudo consent" on={consent} onPress={() => {setConsent(!consent); setErrors({});}} />} />
          {errors.form ? <Text color="bad">{errors.form}</Text> : null}
          <Button label="Register" loading={busy} onPress={submit} />
        </>
      )}
    </ScreenLayout>
  );
};

/** Wallet to card. While a load is open the user can only ask about that one, never start another. */
export const CardLoadSheet = ({navigation}: ScreenProps<'CardLoad'>) => {
  const dispatch = useAppDispatch();
  const balance = useAppSelector(s => s.wallet.bal);
  const pending = useAppSelector(selectCard).pendingLoad;
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<LoadResult | null>(null);
  /** The amount of the load on screen. The saved one is gone once the load is finished. */
  const sent = useRef(pending?.amount ?? 0);
  const run = async (value: number) => {
    sent.current = value;
    setBusy(true);
    const res = await dispatch(loadCard(value));
    setBusy(false);
    setResult(loadCard.fulfilled.match(res) ? res.payload : {status: 'PENDING', message: messages.loadUnknown});
  };
  const start = () => {
    const e = sendMoneyError(Number(amount), balance);
    if (e) {setError(e); return;}
    run(Number(amount));
  };
  const close = () => {if (!busy) {navigation.goBack();}};
  const confirming = !!pending && !(busy && !result);
  return (
    <SheetLayout onClose={close}>
      <Text variant="h3">Add money to card</Text>
      {result?.status === 'SUCCESS' ? (
        <>
          <Text variant="h2" color="good">{inr(sent.current)} added to your card</Text>
          <Text color="muted">Wallet balance: {money(balance)}</Text>
          <Button label="Done" onPress={close} />
        </>
      ) : confirming ? (
        <>
          <Text variant="h2">Confirming {inr(sent.current)}</Text>
          <Text color="muted">{result?.message ?? 'The money is on hold while the card partner confirms. You do not need to pay again.'}</Text>
          <Button label="Check again" loading={busy} onPress={() => run(pending.amount)} />
        </>
      ) : (
        <>
          {result?.status === 'FAILED' ? <Text color="bad">{result.message ?? 'The card was not loaded. The money is back in your wallet.'}</Text> : null}
          <Text color="muted">Wallet balance: {money(balance)}</Text>
          <FormField label="Amount" keyboardType="number-pad" editable={!busy} value={amount} error={error} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setError(null); setResult(null);}} />
          <Button label="Add money" loading={busy} onPress={start} />
        </>
      )}
    </SheetLayout>
  );
};

const LOAD_TEXT: Record<string, string> = {SUCCESS: 'Done', PENDING: 'Confirming', FAILED: 'Not loaded'};
export const CardLoadsScreen = ({navigation}: ScreenProps<'CardLoads'>) => {
  const [items, setItems] = useState<CardLoad[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {setItems(await getLoads());} catch (e) {setError((e as Error).message);}
  }, []);
  useEffect(() => {load();}, [load]);
  return (
    <ScreenLayout title="Load history" onBack={() => navigation.goBack()}>
      {error ? <ErrorState title="Could not load the history" text={error} onRetry={load} />
        : !items ? <Skeleton />
        : !items.length ? <EmptyState text="Nothing loaded yet." />
        : <Card>{items.map(l => (
          <ListItem key={l.id} icon="card" tone={l.status === 'SUCCESS' ? 'good' : l.status === 'FAILED' ? 'rose' : 'amber'} title={LOAD_TEXT[l.status] ?? l.status}
            sub={l.ts === null ? undefined : fmtDateTime(l.ts)} right={<Text variant="bodyBold">{money(l.amount)}</Text>} />
        ))}</Card>}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  plastic: {borderRadius: radius.lg, padding: space.xl, gap: space.lg, minHeight: size.hero, justifyContent: 'space-between'},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
});
