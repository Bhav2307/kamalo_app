import React, {memo, useCallback, useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {Button, Chip, Enter, Icon, IconBox, IconName, Pop, Text} from '../../components/atoms';
import {Band, Card, CardRow, ChipRow, EmptyState, FormField, ListItem, Row} from '../../components/molecules';
import {ListLayout} from '../../components/templates/ListLayout';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {APP_SETTINGS, LIMITS} from '../../data/catalog';
import {selectWallet} from '../../features/wallet/selectors';
import {loadWallet, sendMoney} from '../../features/wallet/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {size, space} from '../../theme';
import type {WalletTxn} from '../../types/models';
import {fmtDateTime, inr, money, uuid} from '../../utils/format';
import {addMoneyError, messages, moneyRecipientError, sendMoneyError} from '../../utils/validators';

const KIND_ICON: Record<string, IconName> = {
  topup: 'plus', payment: 'shop', sent: 'send', received: 'money', refund: 'receipt', convert: 'auto', coins: 'star', card_load: 'card',
  gold_buy: 'star', gold_sell: 'star', coin_order: 'box',
};

/** Entries on the first page fade in one after the other. Later ones are there at once, so scrolling costs nothing extra. */
const LEAD = 10;
/**
 * When each entry comes in, by id. The list removes entries that are far away and draws them again later, so an entry that
 * has been shown is set to null and does not come in twice.
 */
type Delays = Map<string, number | null>;

/** Takes plain values, because each visit loads the passbook anew: an entry that did not change is not drawn again. */
const PassbookRow = memo(({id, delays, kind = '', title, ts, amt, first, last}: {id: string; delays: Delays; kind?: string; title: string; ts: number; amt: number; first: boolean; last: boolean}) => {
  const [delay] = useState(() => delays.get(id) ?? null);
  useEffect(() => {delays.set(id, null);}, [delays, id]);
  return (
    // Only a fade: moving rows would show gaps in the card that they form together.
    <Enter delay={delay} rise={0}>
      <CardRow first={first} last={last}>
        <ListItem icon={KIND_ICON[kind] ?? 'wallet'} tone={amt > 0 ? 'good' : 'rose'} title={title} sub={fmtDateTime(ts)}
          right={<Text variant="bodyBold" color={amt > 0 ? 'good' : 'text'}>{amt > 0 ? '+' : ''}{money(amt)}</Text>} />
      </CardRow>
    </Enter>
  );
});
const txnKey = (x: WalletTxn) => x.id;

/**
 * The parts below are memo components that read only the state they show. All movement runs on the UI thread and ends by
 * itself. Only the balance counts up in JS, for less than a second.
 */
const Balance = memo(() => {
  const full = useAppSelector(s => s.auth.kyc === 'full');
  const bal = useAppSelector(s => s.wallet.bal);
  const ownLimit = useAppSelector(s => s.wallet.limit);
  const added = useAppSelector(s => s.wallet.addedThisMonth);
  useAppSelector(s => s.home.catalogAt); // LIMITS is changed in place when the catalog loads
  const limit = ownLimit ?? (full ? LIMITS.walletBalance : LIMITS.walletMonthly);
  const text = full ? `Limit ${inr(limit)}` : added === undefined ? `Limit ${inr(limit)} a month` : `${money(added)} of ${inr(limit)} added this month`;
  return <Enter delay={0}><Band g="violet" eyebrow="Wallet balance" title={bal} format={money} text={text} /></Enter>;
});

const Actions = memo(() => {
  const nav = useNavigation();
  const full = useAppSelector(s => s.auth.kyc === 'full');
  return (
    <>
      <Enter delay={70}><Button label="Add money" icon="plus" onPress={() => nav.navigate('AddMoney')} /></Enter>
      <Enter delay={140}><Button variant="ghost" label="Send" icon="send" onPress={() => nav.navigate(full ? 'SendMoney' : 'Kyc')} /></Enter>
      <Enter delay={210}><Button variant="ghost" label="Scan & pay" icon="scan" onPress={() => nav.navigate('Scanner')} /></Enter>
      <Enter delay={280}><Text variant="h3">Passbook</Text></Enter>
    </>
  );
});

const BENEFITS = [
  ['bolt', 'amber', 'One-tap payments', 'No UPI PIN for small payments'],
  ['star', 'pink', 'Extra Coins', 'Bonus Coins on wallet payments'],
  ['shield', 'teal', 'Safe and regulated', 'Issued with an RBI-authorised partner'],
] as const;
const Welcome = memo(({start}: {start: boolean}) => {
  const nav = useNavigation();
  return (
    <>
      <Enter delay={0}><Band g="teal" eyebrow="KAMALO PPI Wallet" title="Spend → Save → Earn Coins" text="Pay at stores and online from one balance and earn Coins on every spend." /></Enter>
      <Enter delay={90}><Card>
        {BENEFITS.map(([icon, tone, title, sub], i) => <ListItem key={title} title={title} sub={sub} left={<Pop index={i * 2}><IconBox name={icon} tone={tone} /></Pop>} />)}
      </Card></Enter>
      <Enter delay={180}><Button label={start ? 'Activate with PAN' : 'Complete KYC'} onPress={() => nav.navigate('Kyc')} /></Enter>
    </>
  );
});

export const WalletScreen = ({navigation}: ScreenProps<'Wallet'>) => {
  const t = useT();
  const kyc = useAppSelector(s => s.auth.kyc);
  const closed = useAppSelector(s => s.wallet.active === false);
  const txns = useAppSelector(s => s.wallet.txns);
  const dispatch = useAppDispatch();
  // Asked again on every return, because KYC or a payment can have changed it.
  useFocusEffect(useCallback(() => {dispatch(loadWallet());}, [dispatch]));
  const [delays] = useState<Delays>(() => new Map());
  const count = txns.length;
  const row = useCallback(({item: x, index}: {item: WalletTxn; index: number}) => {
    if (!delays.has(x.id)) {delays.set(x.id, index < LEAD ? 300 + index * 45 : null);}
    return <PassbookRow id={x.id} delays={delays} kind={x.kind} title={x.title} ts={x.ts} amt={x.amt} first={index === 0} last={index === count - 1} />;
  }, [count, delays]);
  const title = `KAMALO ${t('Wallet')}`;
  const back = () => navigation.goBack();
  if (kyc === 'none' || closed) {
    return <ScreenLayout title={title} onBack={back}><Welcome start={kyc === 'none'} /></ScreenLayout>;
  }
  return (
    <ListLayout title={title} onBack={back} data={txns} keyOf={txnKey} renderItem={row} empty={<Enter delay={300}><EmptyState text="No wallet entries yet." /></Enter>}>
      <Balance />
      <Actions />
    </ListLayout>
  );
};

export const AddMoneySheet = ({navigation}: ScreenProps<'AddMoney'>) => {
  const kyc = useAppSelector(s => s.auth.kyc);
  const wallet = useAppSelector(selectWallet);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const pick = useCallback((v: string) => setAmount(v.slice(1)), []);
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">Add money</Text>
      <FormField label="Amount" keyboardType="number-pad" value={amount} error={error} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setError(null);}} />
      <ChipRow live options={APP_SETTINGS.quickAmounts.wallet.map(a => `+${a}`)} value={`+${amount}`} onChange={pick} />
      <Button label="Proceed" onPress={() => {
        const e = addMoneyError(Number(amount), kyc, wallet);
        if (e) {setError(e); return;}
        navigation.replace('Payment', {request: {kind: 'walletAdd', title: 'Add money to wallet', brand: null, amount: Number(amount), coins: 0, noCoins: true, server: {purpose: 'wallet', amount: Number(amount)}}});
      }} />
    </SheetLayout>
  );
};

/** Number and amount, then a last look, then done. */
export const SendMoneySheet = ({navigation}: ScreenProps<'SendMoney'>) => {
  const dispatch = useAppDispatch();
  const balance = useAppSelector(s => s.wallet.bal);
  const own = useAppSelector(s => s.auth.phone);
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [step, setStep] = useState<'details' | 'confirm' | 'done'>('details');
  const [busy, setBusy] = useState(false);
  const [unclear, setUnclear] = useState(false);
  const [errors, setErrors] = useState<{phone?: string | null; amount?: string | null; form?: string | null}>({});
  const requestId = useRef('');
  const next = () => {
    const found = {phone: moneyRecipientError(phone, own), amount: sendMoneyError(Number(amount), balance)};
    setErrors(found);
    if (found.phone || found.amount) {return;}
    // One id for this payment. Every retry of it sends the same one.
    requestId.current = uuid();
    setStep('confirm');
  };
  const send = async () => {
    if (busy) {return;}
    setBusy(true);
    setErrors({});
    const res = await dispatch(sendMoney({to: phone, amount: Number(amount), requestId: requestId.current}));
    setBusy(false);
    if (sendMoney.fulfilled.match(res)) {setStep('done'); return;}
    setErrors({form: res.payload?.message ?? messages.sendUnknown});
    // After an unclear answer the details stay fixed, so that every retry is the same payment. A later refusal
    // (such as too many tries) does not unlock them, because it says nothing about the first try.
    if (res.payload?.unclear === false && !unclear) {setStep('details');} else {setUnclear(true);}
  };
  // Closing in the middle of a call would hide whether the money was sent.
  const close = () => {if (!busy) {navigation.goBack();}};
  return (
    <SheetLayout onClose={close}>
      <Text variant="h3">Send money</Text>
      {step === 'details' ? (
        <>
          <Text color="muted">You have {money(balance)}</Text>
          <FormField label="Recipient's mobile number" keyboardType="number-pad" maxLength={10} value={phone} error={errors.phone} onChangeText={v => {setPhone(v.replace(/\D/g, '')); setErrors({});}} />
          <FormField label="Amount" keyboardType="number-pad" value={amount} error={errors.amount} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setErrors({});}} />
          {errors.form ? <Text color="bad">{errors.form}</Text> : null}
          <Button label="Continue" onPress={next} />
        </>
      ) : step === 'confirm' ? (
        <>
          <Row label="To" value={`+91 ${phone}`} />
          <Row label="Amount" value={inr(Number(amount))} />
          <Text color="muted">Check the number. Money sent to a wrong number may not come back.</Text>
          {errors.form ? <Text color="bad">{errors.form}</Text> : null}
          <Button label={`Send ${inr(Number(amount))}`} icon="send" loading={busy} onPress={send} />
          {busy || unclear ? null : <Button variant="link" label="Change details" onPress={() => setStep('details')} />}
        </>
      ) : (
        <View style={styles.done}>
          <Pop index={0} style={styles.check}><Icon name="check" color="good" size={size.coinLg} /></Pop>
          <Text variant="h2" color="good">{inr(Number(amount))} sent to +91 {phone}</Text>
          <Button label="Done" onPress={close} />
        </View>
      )}
      {step === 'done' ? null : <Chip label="Close" onPress={close} />}
    </SheetLayout>
  );
};
const styles = StyleSheet.create({
  done: {gap: space.md},
  check: {alignSelf: 'center'},
});
