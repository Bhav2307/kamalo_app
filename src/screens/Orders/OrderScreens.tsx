import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Badge, Button, glassStyles, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, Row, Stat, StatRow} from '../../components/molecules';
import {statusOf, TransactionRow} from '../../components/organisms/TransactionList';
import {ListLayout} from '../../components/templates/ListLayout';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {isConfirming, isOrder, selectOrder, selectOrders} from '../../features/orders/selectors';
import {loadOrder, resumePayments, revealOrder} from '../../features/orders/thunks';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {colors, radius, size, space} from '../../theme';
import type {Transaction} from '../../types/models';
import {copy} from '../../utils/clipboard';
import {fmt, fmtDate, fmtDateTime, money, paidTotal} from '../../utils/format';
import {messages} from '../../utils/validators';

const FILTERS = ['All', 'Gift cards', 'Bills', 'Products', 'Stores & UPI', 'Travel', 'Refunds'];

const inFilter = (x: Transaction, filter: string): boolean => {
  if (filter === 'Gift cards') {return x.kind === 'giftcard';}
  if (filter === 'Bills') {return x.kind === 'bill';}
  if (filter === 'Products') {return x.kind === 'product';}
  if (filter === 'Stores & UPI') {return x.kind === 'merchant';}
  if (filter === 'Travel') {return x.kind === 'travel';}
  if (filter === 'Refunds') {return x.status === 'refund_pending' || x.status === 'refunded';}
  return isOrder(x);
};
const keyOf = (x: Transaction) => x.id;
/** Draws one order. It stays the same between renders, so that the rows do too. */
const useOrderRow = (navigate: (screen: 'OrderDetails' | 'Trip', params: {id: string}) => void) => {
  const open = useCallback((id: string) => navigate('OrderDetails', {id}), [navigate]);
  const openTravel = useCallback((id: string) => navigate('Trip', {id}), [navigate]);
  return useCallback(({item}: {item: Transaction}) => <TransactionRow item={item} onPress={item.kind === 'travel' ? openTravel : open} />, [open, openTravel]);
};

export const OrdersScreen = ({navigation}: ScreenProps<'Orders'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  useEffect(() => {dispatch(resumePayments());}, [dispatch]);
  const all = useAppSelector(selectOrders);
  const [filter, setFilter] = useState('All');
  const list = useMemo(() => all.filter(x => inFilter(x, filter)), [all, filter]);
  const row = useOrderRow(navigation.navigate);
  return (
    <ListLayout title={t('My Orders')} onBack={() => navigation.goBack()} data={list} keyOf={keyOf} renderItem={row} gap="md"
      empty={<EmptyState text="No orders here yet." action="Start shopping" onAction={() => navigation.popTo('Tabs', {screen: 'Shop'})} />}>
      <ChipRow options={FILTERS} value={filter} onChange={setFilter} />
    </ListLayout>
  );
};

export const TransactionsScreen = ({navigation}: ScreenProps<'Transactions'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  useEffect(() => {dispatch(resumePayments());}, [dispatch]);
  const all = useAppSelector(selectOrders);
  const totals = useMemo(() => {
    const ok = all.filter(x => x.status === 'success');
    // Money added to the wallet counts when it is spent, not twice.
    return {paid: ok.filter(isOrder).reduce((s, x) => s + paidTotal(x), 0), coins: ok.reduce((s, x) => s + x.coins, 0)};
  }, [all]);
  const row = useOrderRow(navigation.navigate);
  return (
    <ListLayout title={t('Transactions')} onBack={() => navigation.goBack()} data={all} keyOf={keyOf} renderItem={row} gap="md"
      empty={<EmptyState text="No transactions yet." />} after={<Button variant="ghost" label="View Coin ledger" onPress={() => navigation.navigate('Ledger')} />}>
      <StatRow><Stat label="Total paid" value={money(totals.paid)} /><Stat label="Coins earned" value={fmt(totals.coins)} tone="copperHi" /></StatRow>
    </ListLayout>
  );
};

export const OrderDetailsScreen = ({navigation, route}: ScreenProps<'OrderDetails'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const tx = useAppSelector(selectOrder(route.params.id));
  useEffect(() => {dispatch(loadOrder(route.params.id));}, [dispatch, route.params.id]);
  // A notification knows only the order ID, not that the order is a trip.
  const toTrip = tx?.kind === 'travel' && !route.params.plain;
  useEffect(() => {if (toTrip) {navigation.replace('Trip', {id: route.params.id});}}, [toTrip, navigation, route.params.id]);
  if (!tx) {return <ScreenLayout title="Order" onBack={() => navigation.goBack()}><EmptyState text="Order not found." /></ScreenLayout>;}
  return (
    <ScreenLayout title="Order details" onBack={() => navigation.goBack()}>
      <Card><Text variant="title">{tx.title}</Text><Text variant="big">{money(paidTotal(tx))}</Text><Badge label={statusOf(tx)[0]} tone={statusOf(tx)[1]} /></Card>
      {isConfirming(tx) ? <Card><Text color="muted">{tx.kind === 'travel' ? messages.travelPending : messages.providerPending}</Text><Button variant="ghost" label="Check again" onPress={() => dispatch(loadOrder(tx.id))} /></Card> : null}
      {(tx.code || tx.hasCode) && tx.status === 'success' ? (
        tx.revealed && tx.code ? (
          <Card>
            <Row label="Gift card code" value={tx.code ?? ''} /><Row label="PIN" value={tx.pin ?? ''} />
            <Button variant="ghost" label="Copy code" onPress={() => {copy(tx.code ?? ''); toast('Code copied');}} />
          </Card>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Reveal the code" onPress={() => dispatch(revealOrder(tx.id))} style={[styles.scratch, glassStyles.lens]}>
            <Text variant="title" color="ink">Tap to reveal your code</Text>
          </Pressable>
        )
      ) : null}
      <Card>
        {tx.platformFee || tx.feeGst ? (
          <>
            <Row label="Bill" value={money(tx.amount)} /><Row label="Platform fee" value={money(tx.platformFee ?? 0)} />
            <Row label="GST on fee" value={money(tx.feeGst ?? 0)} /><Row label="Total" value={money(paidTotal(tx))} />
          </>
        ) : null}
        <Row label="Date" value={fmtDateTime(tx.ts)} /><Row label="Method" value={tx.method} />
        {tx.ref ? <Row label="BBPS reference" value={tx.ref} /> : null}
        <Row label="Transaction ID" value={tx.id} /><Row label="Coins earned" value={fmt(tx.status === 'success' ? tx.coins : 0)} />
        {tx.coinsUsed ? <Row label="Coins used" value={fmt(tx.status === 'success' ? tx.coinsUsed : 0)} /> : null}
        {tx.reason ? <Row label="Reason" value={tx.reason} /> : null}
      </Card>
      {tx.status === 'refund_pending' || tx.status === 'refunded' ? <Button label="Track refund" onPress={() => navigation.navigate('RefundStatus', {id: tx.id})} /> : null}
      <Button variant="ghost" label="Get help with this order" onPress={() => navigation.navigate('Help')} />
    </ScreenLayout>
  );
};

export const RefundStatusScreen = ({navigation, route}: ScreenProps<'RefundStatus'>) => {
  const dispatch = useAppDispatch();
  const t = useT();
  useEffect(() => {dispatch(loadOrder(route.params.id));}, [dispatch, route.params.id]); // brings the refund date
  const tx = useAppSelector(selectOrder(route.params.id));
  if (!tx) {return <ScreenLayout title="Refund" onBack={() => navigation.goBack()}><EmptyState text="Order not found." /></ScreenLayout>;}
  const done = tx.status === 'refunded';
  const due = tx.refundDue;
  // For a trip, refunded means that the refund has started. While it is pending, support has to complete it.
  const travel = tx.kind === 'travel';
  const steps = [travel ? 'Payment received' : 'Payment failed', travel ? 'Refund started' : 'Refund initiated', 'Bank processing', due ? `Credited by ${fmtDate(due)}` : 'Credited to your account'];
  const reached = travel ? (done ? 2 : 1) : done ? steps.length : 3;
  const title = travel ? (done ? 'Refund started' : 'Support is completing your refund') : done ? 'Refund credited' : 'Refund on the way';
  return (
    <ScreenLayout title={t('Refund status')} onBack={() => navigation.goBack()}>
      <Card><Text variant="h2" color={done ? 'good' : 'warn'}>{title}</Text>{travel ? <Text color="muted">Paid {money(paidTotal(tx))}</Text> : <Text variant="big">{money(paidTotal(tx))}</Text>}</Card>
      <Card>
        {steps.map((s, i) => (
          <View key={s} style={styles.step}><View style={[styles.dot, i < reached && styles.dotOn]} /><Text color={i < reached ? 'text' : 'muted'}>{s}</Text></View>
        ))}
      </Card>
      <Card><Row label="For" value={tx.title} />{/* The order does not say whether a trip was refunded in part, which goes to the wallet. */}{travel ? null : <Row label="To" value={tx.method} />}<Row label="Transaction ID" value={tx.id} />{travel ? <Text color="muted">{messages.travelRefundWhere}</Text> : null}</Card>
      <Button label="Contact support" onPress={() => navigation.navigate('Help')} />
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  scratch: {height: size.scratch, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center'},
  step: {flexDirection: 'row', alignItems: 'center', gap: space.md},
  dot: {width: size.dot * 2, height: size.dot * 2, borderRadius: radius.pill, borderWidth: size.border, borderColor: colors.lineStrong},
  dotOn: {backgroundColor: colors.good, borderColor: colors.good},
});
