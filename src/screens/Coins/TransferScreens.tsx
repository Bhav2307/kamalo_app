import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Button, IconBox, Text} from '../../components/atoms';
import {EmptyState, ErrorState, FormField, ListItem, OtpBoxes, Row, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {getCoinTransfers, quoteCoinTransfer} from '../../features/rewards/api';
import {selectCoins} from '../../features/rewards/selectors';
import {transferCoins} from '../../features/rewards/thunks';
import type {CoinQuote, CoinTransfer} from '../../features/rewards/types';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {size} from '../../theme';
import {coinValue, fmt, fmtDateTime, money, uid} from '../../utils/format';
import {coinAmountError, coinRecipientError, messages} from '../../utils/validators';

const RESEND_SECONDS = 30;
const digits = (v: string) => v.replace(/\D/g, '');

/** Details, then the code that was sent to the recipient, then done. */
export const SendCoinsSheet = ({navigation}: ScreenProps<'SendCoins'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const balance = useAppSelector(selectCoins);
  const own = useAppSelector(s => s.auth.phone);
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [quote, setQuote] = useState<CoinQuote | null>(null);
  const [code, setCode] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [unclear, setUnclear] = useState(false);
  const [errors, setErrors] = useState<{phone?: string | null; amount?: string | null; form?: string | null}>({});
  const [left, setLeft] = useState(0);
  const requestId = useRef('');
  const coins = Number(amount);
  useEffect(() => {
    if (!left) {return;}
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const getCode = async () => {
    const found = {phone: coinRecipientError(phone, own), amount: coinAmountError(coins, balance)};
    // After an unclear answer the Coins may already be gone, so the balance must not stop the retry.
    if (!unclear && (found.phone || found.amount)) {setErrors(found); return;}
    setErrors({});
    setBusy(true);
    try {
      const next = await quoteCoinTransfer(phone, coins);
      // After an unclear answer the id stays the same: the server then returns the first transfer instead of sending again.
      if (!unclear) {requestId.current = uid('CT');}
      setQuote(next);
      setCode('');
      setLeft(RESEND_SECONDS);
    } catch (e) {
      setErrors({form: (e as Error).message});
    } finally {
      setBusy(false);
    }
  };
  const send = async () => {
    if (!quote) {return;}
    setErrors({});
    setBusy(true);
    const res = await dispatch(transferCoins({phone, coins, otpRequestId: quote.otpRequestId, otp: code, requestId: requestId.current}));
    setBusy(false);
    if (transferCoins.fulfilled.match(res)) {setDone(true); return;}
    if (res.payload?.unclear) {setUnclear(true);} else {setCode('');}
    setErrors({form: res.payload?.message ?? messages.transferUnknown});
  };
  // Closing in the middle of a call would hide whether the Coins were sent.
  const close = () => {if (!busy) {navigation.goBack();}};

  if (done) {
    return (
      <SheetLayout onClose={close}>
        <Text variant="h2" color="good">{fmt(coins)} Coins sent</Text>
        <Text color="muted">To +91 {phone}</Text>
        <Button label={t('Done')} onPress={close} />
        <Button variant="link" label={t('Coin transfers')} onPress={() => navigation.replace('CoinTransfers')} />
      </SheetLayout>
    );
  }
  return (
    <SheetLayout onClose={close}>
      <Text variant="h3">{t('Send Coins')}</Text>
      {quote ? (
        <>
          <Row label="To" value={`+91 ${phone}`} />
          <Row label="Coins" value={`${fmt(coins)} (${money(coinValue(coins))})`} />
          {quote.feeCoins !== null ? <Row label="Transfer fee" value={`${fmt(quote.feeCoins)} Coins`} /> : <Text variant="small" color="muted">A transfer fee in Coins may apply.</Text>}
          <Text color="muted">Ask the recipient for the 6-digit code sent to {quote.sentTo || 'their phone'}.</Text>
          <OtpBoxes value={code} onChange={v => {if (!busy) {setCode(v); setErrors({});}}} invalid={!!errors.form && !unclear} />
          {errors.form ? <Text color="bad">{errors.form}</Text> : null}
          <Button label={`Send ${fmt(coins)} Coins`} icon="send" disabled={code.length !== 6} loading={busy} onPress={send} />
          {left ? <Text color="muted" center>Resend code in {left} s</Text> : <Button variant="link" label="Resend code" disabled={busy} onPress={getCode} />}
          {unclear ? null : <Button variant="link" label="Change details" disabled={busy} onPress={() => {setQuote(null); setCode(''); setErrors({});}} />}
        </>
      ) : (
        <>
          <Text color="muted">You have {fmt(balance)} Coins</Text>
          <FormField label="Recipient's mobile number" keyboardType="number-pad" maxLength={10} editable={!busy} value={phone} error={errors.phone} onChangeText={v => {setPhone(digits(v)); setErrors({});}} />
          <FormField label="Coins to send" keyboardType="number-pad" editable={!busy} value={amount} error={errors.amount} onChangeText={v => {setAmount(digits(v)); setErrors({});}} />
          <Text variant="small" color="muted">The recipient must be on KAMALO. We will send them a code to share with you.</Text>
          {errors.form ? <Text color="bad">{errors.form}</Text> : null}
          <Button label="Get code" loading={busy} onPress={getCode} />
        </>
      )}
    </SheetLayout>
  );
};

const TITLE = (x: CoinTransfer) => (x.sent === null ? 'Coin transfer' : x.sent ? 'Sent' : 'Received') + (x.who ? ` · ${x.who}` : '');
export const CoinTransfersScreen = ({navigation}: ScreenProps<'CoinTransfers'>) => {
  const t = useT();
  const [items, setItems] = useState<CoinTransfer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try {setItems(await getCoinTransfers());} catch (e) {setError((e as Error).message);}
  }, []);
  useEffect(() => {load();}, [load]);
  return (
    <ScreenLayout title={t('Coin transfers')} onBack={() => navigation.goBack()}>
      {error ? <ErrorState title="Could not load your transfers" text={error} onRetry={load} />
        : !items ? <Skeleton />
        : !items.length ? <EmptyState text="No Coin transfers yet." />
        : items.map(x => (
          <ListItem key={x.id} left={<IconBox name={x.sent === false ? 'plus' : 'send'} tone={x.sent === false ? 'good' : 'rose'} s={size.back} />} title={TITLE(x)}
            sub={[x.ts === null ? '' : fmtDateTime(x.ts), x.status].filter(Boolean).join(' · ')}
            right={<Text variant="title" color={x.sent === null ? 'text' : x.sent ? 'rose' : 'good'}>{x.sent === null ? '' : x.sent ? '-' : '+'}{fmt(x.coins)}</Text>} />
        ))}
    </ScreenLayout>
  );
};
