import React, {memo, useCallback, useRef, useState} from 'react';
import {View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Button, Chip, IconName, Text} from '../../components/atoms';
import {Band, Card, CardRow, ChipRow, EmptyState, FormField, ListItem, Row} from '../../components/molecules';
import {ListLayout} from '../../components/templates/ListLayout';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {APP_SETTINGS, LIMITS} from '../../data/catalog';
import {selectWallet} from '../../features/wallet/selectors';
import {loadWallet, sendMoney} from '../../features/wallet/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import type {WalletTxn} from '../../types/models';
import {fmtDateTime, inr, money, uuid} from '../../utils/format';
import {addMoneyError, messages, moneyRecipientError, sendMoneyError} from '../../utils/validators';

const KIND_ICON: Record<string, IconName> = {
  topup: 'plus', payment: 'shop', sent: 'send', received: 'money', refund: 'receipt', convert: 'auto', coins: 'star', card_load: 'card',
};

/** Takes plain values, because each visit loads the passbook anew: an entry that did not change is not drawn again. */
const PassbookRow = memo(({kind = '', title, ts, amt, first, last}: {kind?: string; title: string; ts: number; amt: number; first: boolean; last: boolean}) => (
  <CardRow first={first} last={last}>
    <ListItem icon={KIND_ICON[kind] ?? 'wallet'} tone={amt > 0 ? 'good' : 'rose'} title={title} sub={fmtDateTime(ts)}
      right={<Text variant="bodyBold" color={amt > 0 ? 'good' : 'text'}>{amt > 0 ? '+' : ''}{money(amt)}</Text>} />
  </CardRow>
));
const txnKey = (x: WalletTxn) => x.id;

export const WalletScreen = ({navigation}: ScreenProps<'Wallet'>) => {
  const t = useT();
  const kyc = useAppSelector(s => s.auth.kyc);
  const wallet = useAppSelector(selectWallet);
  const dispatch = useAppDispatch();
  // Asked again on every return, because KYC or a payment can have changed it.
  useFocusEffect(useCallback(() => {dispatch(loadWallet());}, [dispatch]));
  const limit = wallet.limit ?? (kyc === 'full' ? LIMITS.walletBalance : LIMITS.walletMonthly);
  const limitText = kyc === 'full' ? `Limit ${inr(limit)}` : wallet.addedThisMonth === undefined ? `Limit ${inr(limit)} a month` : `${money(wallet.addedThisMonth)} of ${inr(limit)} added this month`;
  const count = wallet.txns.length;
  const row = useCallback(({item: x, index}: {item: WalletTxn; index: number}) => (
    <PassbookRow kind={x.kind} title={x.title} ts={x.ts} amt={x.amt} first={index === 0} last={index === count - 1} />
  ), [count]);
  const title = `KAMALO ${t('Wallet')}`;
  const back = () => navigation.goBack();
  if (kyc === 'none' || wallet.active === false) {
    return (
      <ScreenLayout title={title} onBack={back}>
        <Band g="teal" eyebrow="KAMALO PPI Wallet" title="Spend → Save → Earn Coins" text="Pay at stores and online from one balance and earn Coins on every spend." />
        <Card>
          <ListItem icon="bolt" tone="amber" title="One-tap payments" sub="No UPI PIN for small payments" />
          <ListItem icon="star" tone="pink" title="Extra Coins" sub="Bonus Coins on wallet payments" />
          <ListItem icon="shield" tone="teal" title="Safe and regulated" sub="Issued with an RBI-authorised partner" />
        </Card>
        <Button label={kyc === 'none' ? 'Activate with PAN' : 'Complete KYC'} onPress={() => navigation.navigate('Kyc')} />
      </ScreenLayout>
    );
  }
  return (
    <ListLayout title={title} onBack={back} data={wallet.txns} keyOf={txnKey} renderItem={row} empty={<EmptyState text="No wallet entries yet." />}>
      <Band g="violet" eyebrow="Wallet balance" title={money(wallet.bal)} text={limitText} />
      <Button label="Add money" icon="plus" onPress={() => navigation.navigate('AddMoney')} />
      <Button variant="ghost" label="Send" icon="send" onPress={() => navigation.navigate(kyc === 'full' ? 'SendMoney' : 'Kyc')} />
      <Button variant="ghost" label="Scan & pay" icon="scan" onPress={() => navigation.navigate('Scanner')} />
      <Text variant="h3">Passbook</Text>
    </ListLayout>
  );
};

export const AddMoneySheet = ({navigation}: ScreenProps<'AddMoney'>) => {
  const kyc = useAppSelector(s => s.auth.kyc);
  const wallet = useAppSelector(selectWallet);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">Add money</Text>
      <FormField label="Amount" keyboardType="number-pad" value={amount} error={error} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setError(null);}} />
      <ChipRow options={APP_SETTINGS.quickAmounts.wallet.map(a => `+${a}`)} value={`+${amount}`} onChange={v => setAmount(v.slice(1))} />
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
        <View>
          <Text variant="h2" color="good">{inr(Number(amount))} sent to +91 {phone}</Text>
          <Button label="Done" onPress={close} />
        </View>
      )}
      {step === 'done' ? null : <Chip label="Close" onPress={close} />}
    </SheetLayout>
  );
};
