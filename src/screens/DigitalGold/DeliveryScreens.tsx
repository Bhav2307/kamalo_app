import React, {Fragment, memo, useCallback, useEffect, useRef, useState} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Bump, Button, Enter, Flip, glassStyles, Icon, Pop, Shine, Text, Touch} from '../../components/atoms';
import {Card, EmptyState, ErrorState, ListItem, Row, Segmented, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {fetchCoinOrder, getCoinOrderInvoice, getCoinOrders, getCoins, GOLD_PAGE, toCoinOrder} from '../../features/digitalGold/api';
import {grams, MAX_COIN_KINDS, MAX_PER_COIN, orderTotals} from '../../features/digitalGold/math';
import {digitalGoldActions} from '../../features/digitalGold/slice';
import {checkCoinOrder, loadGoldHome, placeCoinOrder} from '../../features/digitalGold/thunks';
import type {CoinOrder, GoldCoin, Metal, OrderItem, Outcome} from '../../features/digitalGold/types';
import {loadWallet} from '../../features/wallet/thunks';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {radius, size, space} from '../../theme';
import {fmtDateTime, money} from '../../utils/format';
import {messages} from '../../utils/validators';
import {addressLine, MAX_ADDRESSES, useAddresses} from './AddressScreens';
import {Invoice, METAL_NAME, MetalCoin, PoweredBy} from './parts';
import {usePages} from '../../hooks/usePages';

const METALS: Metal[] = ['gold', 'silver'];

/** Grams that leave the holding, by metal, and the charges. */
const Totals = ({items}: {items: OrderItem[]}) => {
  const total = orderTotals(items);
  return (
    <>
      {METALS.map(m => (total[m] > 0 ? <Row key={m} label={`From your ${METAL_NAME[m]}`} value={grams(total[m])} /> : null))}
      <Row label="Making and delivery charges" value={money(total.charges)} />
    </>
  );
};

/** The number swells when it is changed. With a steady `onChange` only the card that was tapped is drawn again. */
const CoinCard = memo(({coin, quantity, full, onChange, delay}: {coin: GoldCoin; quantity: number; /** No other kind of coin fits in the order. */ full: boolean; onChange: (sku: string, n: number) => void; delay: number}) => {
  const t = useT();
  const canAdd = quantity < MAX_PER_COIN && !(full && quantity === 0);
  return (
    <Enter delay={delay}>
      <Card style={quantity ? (coin.metal === 'gold' ? glassStyles.goldTint : glassStyles.silverTint) : undefined}>
        <ListItem title={coin.name} sub={[grams(coin.grams), coin.purity ? `Purity ${coin.purity}` : ''].filter(Boolean).join(' · ')}
          left={<Flip turn={0} delay={delay + 120}>{coin.image && /^https:/.test(coin.image) ? <Image source={{uri: coin.image}} style={styles.image} /> : <MetalCoin metal={coin.metal} />}</Flip>}
          right={<View />} />
        <Row label="Making and delivery" value={money(coin.price)} />
        <View style={styles.stepper}>
          <Touch to={0.8} accessibilityLabel={t(`Remove one ${coin.name}`)} disabled={!quantity} onPress={() => onChange(coin.sku, quantity - 1)} style={[styles.step, !quantity && styles.dim]}><Text variant="h2">−</Text></Touch>
          <Bump turn={quantity}><Text variant="h3">{quantity}</Text></Bump>
          <Touch to={0.8} accessibilityLabel={t(`Add one ${coin.name}`)} disabled={!canAdd} onPress={() => onChange(coin.sku, quantity + 1)} style={[styles.step, !canAdd && styles.dim]}><Text variant="h2">+</Text></Touch>
        </View>
      </Card>
    </Enter>
  );
});
/** Coins further down come in together with the last of these, because they are below the screen. */
const LEAD = 4;

/** The coins on sale. While an order is not confirmed only that one can be checked, and no other can start. */
export const GoldCoinsScreen = ({navigation}: ScreenProps<'GoldCoins'>) => {
  const dispatch = useAppDispatch();
  const openOrder = useAppSelector(s => s.digitalGold.openOrder);
  const cart = useAppSelector(s => s.digitalGold.cart) ?? {};
  const [coins, setCoins] = useState<GoldCoin[] | null>(null);
  const [metal, setMetal] = useState<Metal>('gold');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setError(null);
    try {setCoins(await getCoins());} catch (e) {setError((e as Error).message);}
  }, []);
  useEffect(() => {load();}, [load]);
  const check = async () => {
    setBusy(true);
    setMessage(null);
    const out = await dispatch(checkCoinOrder()).unwrap();
    setBusy(false);
    if (!out) {return;}
    if (out.item?.id && navigation.isFocused()) {navigation.navigate('CoinOrder', {id: out.item.id, order: out.item, message: out.status === 'FAILED' ? out.message : undefined}); return;}
    setMessage(out.message ?? messages.coinOrderUnknown);
  };
  const change = useCallback((sku: string, quantity: number) => {dispatch(digitalGoldActions.setCart({sku, quantity}));}, [dispatch]);
  const items: OrderItem[] = (coins ?? []).filter(c => cart[c.sku] > 0).map(c => ({...c, quantity: cart[c.sku]}));
  const shown = coins?.filter(c => c.metal === metal);
  return (
    <ScreenLayout title="Gold coin delivery" onBack={() => navigation.goBack()}>
      <Text color="muted">Get your Digital Gold or Digital Silver at home as coins. The weight leaves your holding.</Text>
      {message ? <Text color={openOrder ? 'muted' : 'bad'}>{message}</Text> : null}
      {openOrder ? (
        <Enter delay={0}><Card>
          <Text variant="h3">Confirming your last coin order</Text>
          {openOrder.items.map(i => <Row key={i.sku} label={coins?.find(c => c.sku === i.sku)?.name ?? i.sku} value={`× ${i.quantity}`} />)}
          <Text color="muted">Please do not order again. Check again sends this same order, and it will not be placed twice.</Text>
          <Button label="Check again" loading={busy} onPress={check} />
        </Card></Enter>
      ) : error ? <ErrorState title="Could not load the coins" text={error} onRetry={load} /> : !shown ? <Skeleton height={size.hero} /> : (
        <>
          <Enter delay={0}><Segmented slide options={METALS.map(m => METAL_NAME[m])} value={METAL_NAME[metal]} onChange={v => setMetal(METALS.find(m => METAL_NAME[m] === v)!)} /></Enter>
          {shown.length ? shown.map((c, i) => (
            <CoinCard key={c.sku} coin={c} quantity={cart[c.sku] ?? 0} full={items.length >= MAX_COIN_KINDS} onChange={change} delay={60 + Math.min(i, LEAD) * 70} />
          )) : <EmptyState text="No coins on sale right now." />}
          {items.length ? (
            <Enter delay={0}><Card style={[styles.clip, glassStyles.goldTint]}>
              <Shine turn={0} />
              <Text variant="h3">Your order</Text>
              {items.map(i => <Row key={i.sku} label={i.name} value={`× ${i.quantity}`} />)}
              <Totals items={items} />
              <Button label="Continue" onPress={() => navigation.navigate('CoinCheckout', {items})} />
            </Card></Enter>
          ) : null}
        </>
      )}
      <Card>
        <ListItem icon="box" tone="teal" title="My coin orders" sub="Track your delivery" onPress={() => navigation.navigate('CoinOrders')} />
        <ListItem icon="home" tone="sky" title="Delivery addresses" onPress={() => navigation.navigate('GoldAddresses')} />
      </Card>
      <PoweredBy />
    </ScreenLayout>
  );
};

/** The address, then a last look at everything, because an order cannot be cancelled from the app. */
export const CoinCheckoutScreen = ({navigation, route}: ScreenProps<'CoinCheckout'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const balance = useAppSelector(s => s.wallet.bal);
  const hasPan = useAppSelector(s => s.auth.kyc !== 'none');
  const home = useAppSelector(s => s.digitalGold.home);
  const {items: addresses, error: addressError, load: loadAddresses} = useAddresses();
  const [items, setItems] = useState(route.params.items);
  const [picked, setPicked] = useState<string | null>(null);
  const [step, setStep] = useState<'address' | 'confirm'>('address');
  const [message, setMessage] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  useFocusEffect(useCallback(() => {dispatch(loadGoldHome()); dispatch(loadWallet());}, [dispatch]));
  // An address that was just added is the one the user wants. A single one needs no choice.
  const known = useRef<string[] | null>(null);
  useEffect(() => {
    if (!addresses) {return;}
    const added = known.current ? addresses.filter(a => !known.current!.includes(a.id)) : [];
    known.current = addresses.map(a => a.id);
    if (added.length === 1) {setPicked(added[0].id);} else if (addresses.length === 1) {setPicked(addresses[0].id);}
  }, [addresses]);

  const address = addresses?.find(a => a.id === picked);
  const total = orderTotals(items);
  const lacking = home ? METALS.find(m => total[m] > home[m] + 1e-9) : undefined;
  const short = total.charges > balance;

  /** The order carries no price, so the coins are read again: the user must agree to today's charges. */
  const next = async () => {
    if (running.current) {return;}
    if (!address) {setMessage(messages.pickAddress); return;}
    running.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const coins = await getCoins();
      const fresh = items.flatMap(i => {const c = coins.find(x => x.sku === i.sku); return c ? [{...c, quantity: i.quantity}] : [];});
      if (fresh.length < items.length) {setMessage('One of these coins is no longer on sale. Go back and choose again.');}
      else if (fresh.some((c, n) => c.price !== items[n].price || c.grams !== items[n].grams)) {setItems(fresh); setMessage('The weight or the charges have changed. Check them and continue.');}
      else {setStep('confirm');}
    } catch (e) {setMessage((e as Error).message);}
    running.current = false;
    setBusy(false);
  };
  const place = async () => {
    if (running.current || !address) {return;}
    running.current = true;
    setBusy(true);
    setMessage(null);
    const out: Outcome<CoinOrder> = await dispatch(placeCoinOrder({addressId: address.id, items: items.map(({sku, quantity}) => ({sku, quantity}))})).unwrap();
    running.current = false;
    setBusy(false);
    if (out.status === 'REFUSED') {
      if (out.code === 'DELIVERY_CLOSED') {setClosed(true);}
      setStep('address');
      setMessage(out.message ?? messages.unknown);
      return;
    }
    dispatch(digitalGoldActions.clearCart());
    // The user may have gone elsewhere in the meantime. That screen must stay.
    if (!navigation.isFocused()) {toast(out.status === 'DONE' ? messages.coinOrderDone : out.status === 'FAILED' ? messages.coinOrderNotDone : messages.coinOrderUnknown); return;}
    if (out.item?.id) {navigation.replace('CoinOrder', {id: out.item.id, order: out.item, message: out.status === 'FAILED' ? out.message : undefined}); return;}
    // The coin screen shows the open order.
    toast(messages.coinOrderUnknown);
    navigation.goBack();
  };

  return (
    <ScreenLayout title={step === 'address' ? 'Delivery' : 'Confirm your order'} onBack={() => (step === 'confirm' && !busy ? setStep('address') : navigation.goBack())}>
      <Enter delay={0}><Card style={[styles.clip, glassStyles.goldTint]}>
        <Shine turn={0} />
        <View style={styles.coins}>{METALS.map((m, i) => (total[m] > 0 ? <Flip key={m} turn={0} delay={120 + i * 120}><MetalCoin metal={m} /></Flip> : null))}</View>
        {items.map(i => <Row key={i.sku} label={i.name} value={`× ${i.quantity}`} />)}
        <Totals items={items} />
      </Card></Enter>
      {step === 'address' ? (
        <Fragment key="address">
          {hasPan ? null : <><Text color="bad">Verify your PAN to order coins.</Text><Button variant="ghost" label="Verify PAN" onPress={() => navigation.navigate('Kyc')} /></>}
          {lacking ? (
            <><Text color="bad">You have {grams(home![lacking])} of {METAL_NAME[lacking]}</Text><Button variant="ghost" label={`Buy ${METAL_NAME[lacking]}`} onPress={() => navigation.navigate('GoldTrade', {side: 'buy', metal: lacking})} /></>
          ) : null}
          {short ? <><Text color="bad">{messages.walletBalance}</Text><Button variant="ghost" label="Add money" icon="plus" onPress={() => navigation.navigate('AddMoney')} /></> : null}
          <Enter delay={90}><Text variant="h3">Deliver to</Text></Enter>
          {addressError ? <ErrorState title="Could not load the addresses" text={addressError} onRetry={loadAddresses} /> : !addresses ? <Skeleton /> : null}
          {addresses?.length ? <Enter delay={130}><Card>{addresses.map(a => (
            <ListItem key={a.id} icon="home" tone="sky" title={a.name} sub={addressLine(a)} right={picked === a.id ? <Enter key="on" delay={0} rise={10}><Icon name="check" color="good" /></Enter> : <View />} onPress={() => {setPicked(a.id); setMessage(null);}} />
          ))}</Card></Enter> : null}
          {addresses && addresses.length < MAX_ADDRESSES ? <Button variant="link" label="Add address" icon="plus" onPress={() => navigation.navigate('GoldAddressForm')} /> : null}
          {message ? <Enter delay={0} rise={8}><Text color="bad">{message}</Text></Enter> : null}
          {closed ? null : <Enter delay={200}><Button label="Continue" loading={busy} disabled={!hasPan || !home || !!lacking || short} onPress={next} /></Enter>}
        </Fragment>
      ) : address ? (
        <Fragment key="confirm">
          <Enter delay={0}><Card>
            <Text variant="h3">Deliver to</Text>
            <Text raw variant="bodyBold">{address.name}</Text>
            <Text raw color="muted">{addressLine(address)}</Text>
            <Text raw color="muted">{address.phone}</Text>
          </Card></Enter>
          <Enter delay={70} style={styles.block}><Text color="muted">The charges are taken from your KAMALO Wallet.</Text>
          <Text color="warn">Check the address. You cannot cancel this order from the app.</Text></Enter>
          <Enter delay={140}><Button label="Place order" loading={busy} onPress={place} /></Enter>
          {busy ? null : <Button variant="link" label="Change details" onPress={() => setStep('address')} />}
        </Fragment>
      ) : <EmptyState text={messages.pickAddress} action="Change details" onAction={() => setStep('address')} />}
      <PoweredBy />
    </ScreenLayout>
  );
};

const STATUS: Record<string, string> = {
  PENDING: 'Confirming', PLACED: 'Order placed', PROCESSING: 'Being prepared', PACKED: 'Packed', DISPATCHED: 'On the way', DELIVERED: 'Delivered',
  RTO: 'Returned to sender', CANCELLED: 'Cancelled', FAILED: 'Not placed',
};
const NOTE: Record<string, string> = {
  PENDING: 'We are waiting for the answer. Please do not order again.', RTO: 'The delivery did not work. Please contact support.',
  CANCELLED: 'The charges are refunded to your wallet.', FAILED: 'The charges are refunded to your wallet.',
};
const STEPS = ['PLACED', 'PROCESSING', 'PACKED', 'DISPATCHED', 'DELIVERED'];
const ENDED = ['RTO', 'CANCELLED', 'FAILED'];
/** The server can add a status later. It is better shown as it is than hidden. */
const statusText = (s: string): string => STATUS[s] ?? (s || 'Confirming');

export const CoinOrderScreen = ({navigation, route}: ScreenProps<'CoinOrder'>) => {
  const {id, order: given, message} = route.params;
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector(s => s.digitalGold.openOrder?.orderId === id);
  const [order, setOrder] = useState<CoinOrder | undefined>(given);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** Makes the server ask Augmont where the order is. The open order goes through the store, which then lets go of it. */
  const load = async () => {
    setBusy(true);
    setError(null);
    try {
      const fresh = isOpen ? (await dispatch(checkCoinOrder()).unwrap())?.item : toCoinOrder((await fetchCoinOrder(id)) ?? {});
      if (fresh?.id) {setOrder(fresh);} else if (!order) {throw new Error(messages.unknown);}
    } catch (e) {setError((e as Error).message);}
    setBusy(false);
  };
  const first = useRef(load);
  useEffect(() => {first.current();}, []);
  const at = order ? STEPS.indexOf(order.status) : -1;
  return (
    <ScreenLayout title="Coin order" onBack={() => navigation.goBack()}>
      {!order ? (error ? <ErrorState title="Could not load the order" text={error} onRetry={load} /> : <Skeleton height={size.hero} />) : (
        <>
          {/* Another status comes in anew. */}
          <View key={order.status} style={styles.centre}>
            <Pop index={0}><Icon name={ENDED.includes(order.status) ? 'close' : order.status === 'PENDING' ? 'clock' : order.status === 'DELIVERED' ? 'check' : 'box'}
              color={ENDED.includes(order.status) ? 'bad' : order.status === 'PENDING' ? 'amber' : 'good'} size={size.coinXl} /></Pop>
            <Text variant="h2" center>{statusText(order.status)}</Text>
            {message && order.status === 'FAILED' ? <Text color="muted" center>{message}</Text> : null}
            {NOTE[order.status] ? <Text color="muted" center>{NOTE[order.status]}</Text> : null}
          </View>
          {order.status === 'RTO' ? <Button label="Contact support" onPress={() => navigation.navigate('Help')} /> : null}
          {at >= 0 ? <Card>{STEPS.map((s, i) => (
            // A step that is reached while the page is open comes in anew.
            <Enter key={`${s}${i <= at}`} delay={120 + i * 90} rise={14} style={styles.track}><Icon name={i <= at ? 'check' : 'clock'} color={i <= at ? 'good' : 'faint'} size={size.iconSm} /><Text color={i <= at ? 'text' : 'faint'}>{STATUS[s]}</Text></Enter>
          ))}</Card> : null}
          {order.courier || order.tracking ? (
            <Card>
              {order.courier ? <Row label="Courier" value={order.courier} /> : null}
              {order.tracking ? <Row label="Tracking number" value={order.tracking} /> : null}
            </Card>
          ) : null}
          <Enter delay={200}><Card>
            {order.items.map((i, n) => <Row key={`${i.sku}-${n}`} label={i.name} value={`× ${i.quantity}`} />)}
            {order.gold > 0 ? <Row label={METAL_NAME.gold} value={grams(order.gold)} /> : null}
            {order.silver > 0 ? <Row label={METAL_NAME.silver} value={grams(order.silver)} /> : null}
            <Row label="Making and delivery charges" value={money(order.charges)} />
            {order.ts === null ? null : <Row label="Date" value={fmtDateTime(order.ts)} />}
            <Row label="Order ID" value={order.id} />
          </Card></Enter>
          {order.address ? <Card><Text variant="h3">Deliver to</Text><Text raw variant="bodyBold">{order.address.name}</Text><Text raw color="muted">{addressLine(order.address)}</Text></Card> : null}
          {error ? <Text color="bad">{error}</Text> : null}
          {ENDED.includes(order.status) || order.status === 'DELIVERED' ? null : <Button variant="ghost" label="Check again" loading={busy} onPress={load} />}
          {['', 'PENDING', 'FAILED', 'CANCELLED'].includes(order.status) ? null : <Invoice fetch={() => getCoinOrderInvoice(id)} />}
        </>
      )}
      <PoweredBy />
    </ScreenLayout>
  );
};

export const CoinOrdersScreen = ({navigation}: ScreenProps<'CoinOrders'>) => {
  const {items, more, busy, error, loadMore, retry} = usePages(getCoinOrders, GOLD_PAGE);
  return (
    <ScreenLayout title="My coin orders" onBack={() => navigation.goBack()}>
      {items?.length ? <Card>{items.map(o => (
        <ListItem key={o.id} icon="box" tone={o.status === 'DELIVERED' ? 'good' : ENDED.includes(o.status) ? 'rose' : 'amber'} title={o.items.map(i => `${i.name} × ${i.quantity}`).join(', ') || o.id}
          sub={[statusText(o.status), o.ts === null ? '' : fmtDateTime(o.ts)].filter(Boolean).join(' · ')} right={<Text variant="bodyBold">{money(o.charges)}</Text>}
          onPress={() => navigation.navigate('CoinOrder', {id: o.id, order: o})} />
      ))}</Card> : items ? <EmptyState text="No coin orders yet." /> : error ? null : <Skeleton />}
      {error ? <ErrorState title="Could not load the orders" text={error} onRetry={retry} /> : more ? <Button variant="link" label="Show more" loading={busy} onPress={loadMore} /> : null}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  image: {width: size.iconBox, height: size.iconBox, borderRadius: radius.sm},
  stepper: {flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.xl},
  step: {width: size.back, height: size.back, alignItems: 'center', justifyContent: 'center'},
  dim: {opacity: 0.4},
  centre: {alignItems: 'center', gap: space.md},
  clip: {overflow: 'hidden'},
  coins: {flexDirection: 'row', justifyContent: 'center', gap: space.sm},
  block: {gap: space.lg},
  track: {flexDirection: 'row', alignItems: 'center', gap: space.md},
});
