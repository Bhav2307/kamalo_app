import React, {Fragment, memo, useCallback, useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Button, Enter, Flip, glassStyles, Icon, Pop, Shake, Shine, Text} from '../../components/atoms';
import {Card, EmptyState, ErrorState, FormField, ListItem, Row, Segmented, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {fetchTrade, getTradeInvoice, getTrades, GOLD_PAGE, toTrade} from '../../features/digitalGold/api';
import {amountForGrams, buyError, cutGrams, grams, gramsForAmount, gramsInput, sellError} from '../../features/digitalGold/math';
import {checkTrade, loadGoldHome, startTrade} from '../../features/digitalGold/thunks';
import type {Metal, OpenTrade, Outcome, Trade} from '../../features/digitalGold/types';
import {loadWallet} from '../../features/wallet/thunks';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {radius, size, space} from '../../theme';
import {digits, fmtDateTime, money} from '../../utils/format';
import {messages} from '../../utils/validators';
import {Countdown, Invoice, METAL_NAME, MetalCoin, perGram, PoweredBy} from './parts';
import {usePages} from '../../hooks/usePages';
import {useRates} from './useRates';

const METALS: Metal[] = ['gold', 'silver'];

const Confirming = ({trade, message, busy, onCheck}: {trade: OpenTrade; message: string | null; busy: boolean; onCheck: () => void}) => (
  <Enter delay={0}><Card>
    <Text variant="h2">Confirming</Text>
    <Row label={trade.side === 'buy' ? 'You are buying' : 'You are selling'} value={METAL_NAME[trade.metal]} />
    <Row label={trade.side === 'buy' ? 'Amount' : 'Weight'} value={trade.side === 'buy' ? money(trade.amount) : grams(trade.grams)} />
    <Text color="muted">{message ?? messages.tradeUnknown}</Text>
    <Button label="Check again" loading={busy} onPress={onCheck} />
  </Card></Enter>
);

/** The metal and its price. The coin turns and light crosses the card when the metal is changed or a new price arrives. */
const MetalCard = memo(({metal, buying, rate, till}: {metal: Metal; buying: boolean; rate: number; till: number}) => {
  const turn = till + (metal === 'gold' ? 0 : 1);
  return (
    <View style={[styles.metal, metal === 'gold' ? glassStyles.goldTint : glassStyles.silverTint]}>
      <Shine turn={turn} delay={350} />
      <Flip turn={turn} delay={120}><MetalCoin metal={metal} s={size.coinLg} /></Flip>
      <View style={styles.grow}>
        <Row label={buying ? 'Price, with GST' : 'Price'} value={perGram(rate)} />
        <Countdown till={till} />
      </View>
    </View>
  );
});

/**
 * Buy or sell: the amount, then a last look, then the receipt. The user always agrees to the price that is sent: when a new
 * one arrives during the last look, it has to be accepted first. An open trade takes the whole screen until it has an answer.
 */
export const GoldTradeScreen = ({navigation, route}: ScreenProps<'GoldTrade'>) => {
  const {side} = route.params;
  const buying = side === 'buy';
  const dispatch = useAppDispatch();
  const toast = useToast();
  const balance = useAppSelector(s => s.wallet.bal);
  const home = useAppSelector(s => s.digitalGold.home);
  const openTrade = useAppSelector(s => s.digitalGold.openTrade);
  const {rates, error: rateError, reload} = useRates();
  const [metal, setMetal] = useState<Metal>(route.params.metal ?? 'gold');
  const [typed, setTyped] = useState('');
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  /** The price per gram that the user has seen on the last look. */
  const [agreed, setAgreed] = useState<number | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  /** How often an amount was not accepted. */
  const [refused, setRefused] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  useFocusEffect(useCallback(() => {dispatch(loadGoldHome()); dispatch(loadWallet());}, [dispatch]));

  const held = home?.[metal] ?? 0;
  const value = Number(typed);
  const price = rates ? rates[metal] : null;
  const rate = price ? (buying ? price.buyWithGst : price.sell) : null;
  const short = buying && value > balance;
  const clear = () => {setFieldError(null); setMessage(null);};

  const run = async (ask: () => Promise<Outcome<Trade> | null>) => {
    if (running.current) {return;}
    running.current = true;
    setBusy(true);
    setMessage(null);
    const out = await ask().catch((): Outcome<Trade> => ({status: 'PENDING', message: messages.tradeUnknown}));
    running.current = false;
    setBusy(false);
    if (!out) {return;}
    if (out.status === 'PENDING') {setStep('form'); setMessage(out.message ?? null); return;}
    if (out.status === 'REFUSED') {
      // With a new price the user stays at the last look and decides again.
      if (out.code === 'PRICE_CHANGED') {setAgreed(null);} else {setStep('form');}
      setMessage(out.message ?? messages.unknown);
      return;
    }
    setStep('form');
    setTyped('');
    // The user may have gone elsewhere in the meantime. That screen must stay.
    if (!navigation.isFocused()) {toast(out.status === 'DONE' ? messages.tradeDone : messages.tradeNotDone); return;}
    navigation.replace('GoldReceipt', {id: out.item?.id ?? '', trade: out.item, message: out.status === 'FAILED' ? out.message : undefined});
  };
  const next = () => {
    if (!price) {return;}
    const e = buying ? buyError(value, balance) ?? (gramsForAmount(value, price) > 0 ? null : 'This amount is too small') : sellError(value, held);
    setFieldError(e);
    setMessage(null);
    if (e) {setRefused(n => n + 1); return;}
    setAgreed(rate);
    setStep('confirm');
  };
  const send = () => {
    if (!rates) {return;}
    const {blockId} = rates;
    run(() => dispatch(startTrade(buying ? {side: 'buy', metal, blockId, amount: value} : {side: 'sell', metal, blockId, grams: value})).unwrap());
  };

  const priceLine = rateError ? <ErrorState title="Could not load the price" text={rateError} onRetry={reload} /> : rate === null ? <Skeleton /> : (
    <View>
      <Row label={buying ? 'Price, with GST' : 'Price'} value={perGram(rate)} />
      <Countdown till={rates!.validTill} />
    </View>
  );
  return (
    <ScreenLayout title={buying ? 'Buy' : 'Sell'} onBack={() => navigation.goBack()}>
      {openTrade && !(busy && step === 'confirm') ? (
        <Confirming trade={openTrade} message={message} busy={busy} onCheck={() => run(() => dispatch(checkTrade()).unwrap())} />
      ) : home && !home.registered ? (
        <EmptyState text="Open your gold account first" action="Open gold account" onAction={() => navigation.navigate('GoldRegister')} />
      ) : step === 'form' ? (
        <Fragment key="form">
          <Enter delay={0}><Segmented slide options={METALS.map(m => METAL_NAME[m])} value={METAL_NAME[metal]} onChange={v => {setMetal(METALS.find(m => METAL_NAME[m] === v)!); setTyped(''); clear();}} /></Enter>
          {metal === 'gold' ? <Enter delay={60}><Text variant="small" color="muted">24K 999 Purity</Text></Enter> : null}
          {rates && rate !== null && !rateError ? <Enter delay={60}><MetalCard metal={metal} buying={buying} rate={rate} till={rates.validTill} /></Enter> : priceLine}
          <Enter delay={130} style={styles.block}>
            <Text color="muted">You have {buying ? money(balance) : grams(held)}</Text>
            <Shake turn={refused}>
              {buying
                ? <FormField label="Amount in rupees" keyboardType="number-pad" value={typed} error={fieldError} onChangeText={v => {setTyped(digits(v)); clear();}} />
                : <FormField label="Weight in grams" keyboardType="decimal-pad" value={typed} error={fieldError} onChangeText={v => {setTyped(gramsInput(v)); clear();}} />}
            </Shake>
            {!buying && held > 0 ? <Button variant="link" label="Sell all" onPress={() => {setTyped(String(cutGrams(held))); clear();}} /> : null}
            {price && value > 0 ? <Enter delay={0} rise={12}><Row label={buying ? 'You get about' : 'You receive about'} value={buying ? grams(gramsForAmount(value, price)) : money(amountForGrams(value, price))} /></Enter> : null}
          </Enter>
          {message ? <Enter delay={0} rise={8}><Text color="bad">{message}</Text></Enter> : null}
          {short ? <Enter delay={0} rise={12}><Button variant="ghost" label="Add money" icon="plus" onPress={() => navigation.navigate('AddMoney')} /></Enter> : null}
          <Enter delay={200}><Button label="Continue" disabled={!price} onPress={next} /></Enter>
        </Fragment>
      ) : (
        <Fragment key="confirm">
          <Enter delay={0}>
            <Card style={[styles.clip, metal === 'gold' ? glassStyles.goldTint : glassStyles.silverTint]}>
              <Shine turn={0} />
              <View style={styles.title}><Flip turn={0} delay={120}><MetalCoin metal={metal} /></Flip><Text variant="h3" style={styles.grow}>{buying ? 'Check your purchase' : 'Check your sale'}</Text></View>
              <Row label="Metal" value={METAL_NAME[metal]} />
              {buying ? <Row label="You pay" value={money(value)} /> : <Row label="You sell" value={grams(value)} />}
              {priceLine}
              {price ? (buying ? (
                <><Row label="GST in this amount" value={money((value * price.buyGst) / price.buyWithGst)} /><Row label="You get about" value={grams(gramsForAmount(value, price))} /></>
              ) : <Row label="You receive about" value={money(amountForGrams(value, price))} />) : null}
              <Text variant="small" color="muted">{buying ? 'The money is taken from your KAMALO Wallet.' : 'The money goes to your KAMALO Wallet.'}</Text>
            </Card>
          </Enter>
          {message ? <Enter delay={0} rise={8}><Text color="bad">{message}</Text></Enter> : null}
          {rate !== null && rate !== agreed && !busy ? (
            <Enter key="new" delay={0} rise={12} style={styles.block}><Text color="warn">The price is now {perGram(rate)}. Nothing has been {buying ? 'bought' : 'sold'} yet.</Text><Button label="Accept new price" onPress={() => {setAgreed(rate); setMessage(null);}} /></Enter>
          ) : <Enter key="send" delay={90}><Button label={buying ? `Buy for ${money(value)}` : `Sell ${grams(value)}`} disabled={rate === null} loading={busy} onPress={send} /></Enter>}
          {busy ? null : <Enter delay={150}><Button variant="link" label="Change details" onPress={() => {setStep('form'); setMessage(null);}} /></Enter>}
        </Fragment>
      )}
      <PoweredBy />
    </ScreenLayout>
  );
};

const done = (t: Trade): string => (t.side === 'buy' ? 'Bought' : 'Sold');
const STATUS: Record<string, string> = {SUCCESS: 'Done', PENDING: 'Confirming', FAILED: 'Not done', CANCELLED: 'Cancelled'};
const NOT_DONE: Record<string, string> = {FAILED: 'This trade was not made.', CANCELLED: 'Augmont cancelled this trade.'};

export const GoldReceiptScreen = ({navigation, route}: ScreenProps<'GoldReceipt'>) => {
  const {id, trade: given, message} = route.params;
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector(s => !!id && s.digitalGold.openTrade?.tradeId === id);
  const [trade, setTrade] = useState<Trade | undefined>(given);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Makes the server ask Augmont again. The open trade goes through the store, which then lets go of it. */
  const load = async () => {
    setBusy(true);
    setError(null);
    try {
      const fresh = isOpen ? (await dispatch(checkTrade()).unwrap())?.item : toTrade((await fetchTrade(id)) ?? {});
      if (fresh?.id) {setTrade(fresh);} else if (!trade) {throw new Error(messages.unknown);}
    } catch (e) {setError((e as Error).message);}
    setBusy(false);
  };
  const first = useRef(load);
  useEffect(() => {if (id && (!given || given.status === 'PENDING')) {first.current();}}, [given, id]);
  const good = trade?.status === 'SUCCESS';
  const waiting = !!trade && !good && !NOT_DONE[trade.status];
  return (
    <ScreenLayout title="Receipt" onBack={() => navigation.goBack()}>
      {!trade ? (error ? <ErrorState title="Could not load the receipt" text={error} onRetry={load} /> : <Skeleton height={size.hero} />) : (
        <>
          {/* Another status comes in anew. */}
          <View key={trade.status} style={styles.centre}>
            <Pop index={0}><Icon name={good ? 'check' : waiting ? 'clock' : 'close'} color={good ? 'good' : waiting ? 'amber' : 'bad'} size={size.coinXl} /></Pop>
            <Text variant="h2" center>{good ? `${done(trade)} ${grams(trade.grams)}` : STATUS[trade.status] ?? 'Confirming'}</Text>
            {good ? null : <Text color="muted" center>{waiting ? messages.tradeUnknown : message ?? NOT_DONE[trade.status]}</Text>}
          </View>
          <Enter delay={120}><Card style={styles.clip}>
            {good ? <Shine turn={0} /> : null}
            <Row label="Metal" value={METAL_NAME[trade.metal]} />
            {trade.metal === 'gold' ? <Row label="Purity" value="24K 999 Purity" /> : null}
            <Row label="Weight" value={grams(trade.grams)} />
            <Row label={trade.side === 'buy' ? 'Price, without GST' : 'Price'} value={perGram(trade.rate)} />
            <Row label={trade.side === 'buy' ? 'Amount, with GST' : 'Amount'} value={money(trade.amount)} />
            {trade.ts === null ? null : <Row label="Date" value={fmtDateTime(trade.ts)} />}
            {trade.id ? <Row label="Trade ID" value={trade.id} /> : null}
          </Card></Enter>
          {error ? <Text color="bad">{error}</Text> : null}
          {waiting && id ? <Button label="Check again" loading={busy} onPress={load} /> : null}
          {good && trade.id ? <Enter delay={220}><Invoice fetch={() => getTradeInvoice(trade.id)} /></Enter> : null}
        </>
      )}
      <PoweredBy />
    </ScreenLayout>
  );
};

export const GoldHistoryScreen = ({navigation}: ScreenProps<'GoldHistory'>) => {
  const {items, more, busy, error, loadMore, retry} = usePages(getTrades, GOLD_PAGE);
  return (
    <ScreenLayout title="History" onBack={() => navigation.goBack()}>
      {items?.length ? <Card>{items.map(x => (
        <ListItem key={x.id} icon={x.side === 'buy' ? 'plus' : 'money'} tone={x.status === 'SUCCESS' ? 'good' : NOT_DONE[x.status] ? 'rose' : 'amber'}
          title={`${x.side === 'buy' ? 'Buy' : 'Sell'} · ${METAL_NAME[x.metal]}`}
          sub={[grams(x.grams), x.ts === null ? '' : fmtDateTime(x.ts), x.status === 'SUCCESS' ? '' : STATUS[x.status] ?? 'Confirming'].filter(Boolean).join(' · ')}
          right={<Text variant="bodyBold">{money(x.amount)}</Text>} onPress={() => navigation.navigate('GoldReceipt', {id: x.id, trade: x})} />
      ))}</Card> : items ? <EmptyState text="No trades yet." /> : error ? null : <Skeleton />}
      {error ? <ErrorState title="Could not load the history" text={error} onRetry={retry} />
        : more ? <Button variant="link" label="Show more" loading={busy} onPress={loadMore} /> : null}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  centre: {alignItems: 'center', gap: space.md},
  metal: {flexDirection: 'row', alignItems: 'center', gap: space.lg, borderRadius: radius.xl, padding: space.lg, overflow: 'hidden'},
  grow: {flex: 1},
  /** The same room between its parts as the page has. */
  block: {gap: space.lg},
  title: {flexDirection: 'row', alignItems: 'center', gap: space.md},
  clip: {overflow: 'hidden'},
});
