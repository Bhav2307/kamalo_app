import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {Button, Text} from '../../components/atoms';
import {Card, EmptyState, ErrorState, ListItem, PinPad, Row, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {getCardDetails, getCardTransactions, setCardPin, TRANSACTIONS_PAGE} from '../../features/card/api';
import {changeCard} from '../../features/card/thunks';
import type {CardDetails, CardTransaction} from '../../features/card/types';
import {useAppDispatch, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {fmtDateTime, money} from '../../utils/format';
import {messages} from '../../utils/validators';

export const CardTransactionsScreen = ({navigation}: ScreenProps<'CardTransactions'>) => {
  const [items, setItems] = useState<CardTransaction[] | null>(null);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async (next: number) => {
    setBusy(true);
    setError(null);
    try {
      const got = await getCardTransactions(next);
      // A new payment moves the older ones down a page, so the same one can come twice.
      setItems(old => (next === 1 || !old ? got : [...old, ...got.filter(x => !old.some(o => o.id === x.id))]));
      setPage(next);
      setMore(got.length === TRANSACTIONS_PAGE);
    } catch (e) {setError((e as Error).message);}
    setBusy(false);
  }, []);
  useEffect(() => {load(1);}, [load]);
  return (
    <ScreenLayout title="Card transactions" onBack={() => navigation.goBack()}>
      <Text color="muted">Last 30 days</Text>
      {items?.length ? <Card>{items.map(x => (
        <ListItem key={x.id} icon="receipt" tone="teal" title={x.type || 'Card payment'} sub={[x.ts === null ? '' : fmtDateTime(x.ts), x.status].filter(Boolean).join(' · ')}
          right={<Text variant="bodyBold">{money(x.amount)}</Text>} />
      ))}</Card> : items ? <EmptyState text="No card transactions yet." /> : error ? null : <Skeleton />}
      {error ? <ErrorState title="Could not load the transactions" text={error} onRetry={() => load(items ? page + 1 : 1)} />
        : more ? <Button variant="link" label="Show more" loading={busy} onPress={() => load(page + 1)} /> : null}
    </ScreenLayout>
  );
};

const SHOW_SECONDS = 30;
/** The number and CVV live in this sheet only. They go after a short time, and as soon as the user leaves the app. */
export const CardDetailsSheet = ({navigation}: ScreenProps<'CardDetails'>) => {
  const [details, setDetails] = useState<CardDetails | null>(null);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Goes up when the details are hidden, so that an answer that comes later is thrown away. */
  const turn = useRef(0);
  const hide = useCallback(() => {turn.current++; setDetails(null); setBusy(false);}, []);
  const show = useCallback(async () => {
    const mine = ++turn.current;
    setBusy(true);
    setError(null);
    try {
      const got = await getCardDetails();
      if (mine !== turn.current) {return;}
      setDetails(got);
      setLeft(SHOW_SECONDS);
    } catch (e) {
      if (mine !== turn.current) {return;}
      setError((e as Error).message);
    }
    setBusy(false);
  }, []);
  useEffect(() => {show(); return hide;}, [show, hide]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {if (state !== 'active') {hide();}});
    return () => sub.remove();
  }, [hide]);
  useEffect(() => {
    if (!details) {return;}
    if (left <= 0) {hide(); return;}
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [details, hide, left]);
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">Card details</Text>
      {details ? (
        <>
          <Text variant="h2" raw>{details.number.replace(/\s/g, '').replace(/(.{4})(?=.)/g, '$1 ')}</Text>
          <Row label="Expiry" value={details.expiry} />
          <Row label="CVV" value={details.cvv} />
          {details.type ? <Row label="Card type" value={details.type} /> : null}
          <Text color="muted">Hidden in {left} s. Never share these details with anyone.</Text>
          <Button label="Hide now" onPress={() => navigation.goBack()} />
        </>
      ) : busy ? <Skeleton /> : (
        <>
          {error ? <Text color="bad">{error}</Text> : <Text color="muted">Your card details are hidden to keep them safe.</Text>}
          <Button label={error ? 'Try again' : 'Show again'} onPress={show} />
          <Button variant="link" label="Close" onPress={() => navigation.goBack()} />
        </>
      )}
    </SheetLayout>
  );
};

/** The PIN is typed twice. It stays in this sheet and is gone when the sheet closes. */
export const CardPinSheet = ({navigation}: ScreenProps<'CardPin'>) => {
  const [first, setFirst] = useState('');
  const [pin, setPin] = useState('');
  const [step, setStep] = useState<'new' | 'again' | 'done'>('new');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const restart = (message: string) => {setFirst(''); setPin(''); setStep('new'); setError(message);};
  const submit = async () => {
    if (busy) {return;}
    setError(null);
    if (step === 'new') {setFirst(pin); setPin(''); setStep('again'); return;}
    if (pin !== first) {restart(messages.pinMismatch); return;}
    setBusy(true);
    try {
      await setCardPin(pin);
      setFirst('');
      setPin('');
      setStep('done');
    } catch (e) {restart((e as Error).message);}
    setBusy(false);
  };
  const close = () => {if (!busy) {navigation.goBack();}};
  return (
    <SheetLayout onClose={close}>
      <Text variant="h3">Set card PIN</Text>
      {step === 'done' ? (
        <>
          <Text variant="h2" color="good">Your card PIN is set</Text>
          <Button label="Done" onPress={close} />
        </>
      ) : (
        <>
          <Text color="muted">{step === 'new' ? 'Choose a 4-digit PIN' : 'Enter the same PIN again'}</Text>
          {error ? <Text color="bad">{error}</Text> : null}
          {busy ? <Text color="muted" center>Setting your PIN…</Text> : <PinPad length={4} value={pin} onChange={setPin} onSubmit={submit} />}
          <Button variant="link" label="Cancel" disabled={busy} onPress={close} />
        </>
      )}
    </SheetLayout>
  );
};

export const CardBlockSheet = ({navigation}: ScreenProps<'CardBlock'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const block = async () => {
    setBusy(true);
    setError(null);
    const res = await dispatch(changeCard('block'));
    setBusy(false);
    if (changeCard.rejected.match(res)) {setError(res.error.message ?? messages.unknown); return;}
    toast('Card blocked');
    navigation.goBack();
  };
  const close = () => {if (!busy) {navigation.goBack();}};
  return (
    <SheetLayout onClose={close}>
      <Text variant="h3">Block this card for good?</Text>
      <Text color="muted">You will never be able to use or unlock this card again. If you only want to stop payments for a while, lock it instead.</Text>
      {error ? <Text color="bad">{error}</Text> : null}
      <Button label="Keep my card" disabled={busy} onPress={close} />
      <Button variant="ghost" label="Yes, block for good" loading={busy} onPress={block} />
    </SheetLayout>
  );
};
