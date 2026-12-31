import React, {memo, useCallback, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {Badge, Button, Text} from '../../components/atoms';
import {Card, EmptyState, ErrorState, ListItem, Row, Skeleton} from '../../components/molecules';
import {ListLayout} from '../../components/templates/ListLayout';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {selectOrder} from '../../features/orders/selectors';
import {syncAfterPayment} from '../../features/sync/thunks';
import {cancelTrip, getTrip, getTrips, getVoucher, TRIPS_PAGE} from '../../features/travel/api';
import {tripFacts} from '../../features/travel/details';
import {CHECK_MS, isWaiting, refundTo} from '../../features/travel/rules';
import type {Trip} from '../../features/travel/types';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import {usePages} from '../../hooks/usePages';
import {searchAgain} from '../../navigation/openTrip';
import type {ScreenProps} from '../../navigation/types';
import {isUnclear} from '../../services/apiClient';
import {size} from '../../theme';
import {money} from '../../utils/format';
import {messages} from '../../utils/validators';
import {CancellationTerms, Facts, HotelTerms, TRAVEL_ICON, TRIP_LABEL} from './parts';

const NOTE: Partial<Record<Trip['status'], string>> = {
  queued: messages.travelWaiting, pending: messages.travelWaiting, failed: messages.travelFailed, cancelling: messages.travelCancelling, unknown: messages.travelStatus,
};

const REFUND_NOTE = {none: messages.travelRefundNone, wallet: messages.travelRefundWallet, source: messages.travelRefundSource};

/** Reads the trip when the screen opens, and again every two minutes while its result is on its way. */
const useTrip = (id: string, given?: Trip) => {
  const dispatch = useAppDispatch();
  const [trip, setTrip] = useState<Trip | undefined>(given);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const read = useRef(0);
  const last = useRef(given?.status);
  const load = useCallback(async () => {
    const mine = ++read.current;
    setBusy(true);
    try {
      const fresh = await getTrip(id);
      if (mine !== read.current) {return;}
      // The result has arrived. A failure or a cancellation moves money and Coins.
      if (last.current && isWaiting(last.current) && !isWaiting(fresh.status)) {dispatch(syncAfterPayment());}
      last.current = fresh.status;
      setTrip(fresh);
      setError(null);
    } catch (e) {if (mine === read.current) {setError((e as Error).message || messages.unknown);}}
    if (mine === read.current) {setBusy(false);}
  }, [dispatch, id]);
  useFocusEffect(useCallback(() => {
    load();
    return () => {read.current++; setBusy(false);};
  }, [load]));
  const waiting = !!trip && isWaiting(trip.status);
  useFocusEffect(useCallback(() => {
    if (!waiting) {return;}
    const timer = setInterval(() => {if (AppState.currentState !== 'background') {load();}}, CHECK_MS);
    return () => clearInterval(timer);
  }, [waiting, load]));
  return {trip, error, busy, load};
};

const Voucher = ({id}: {id: string}) => {
  const [voucher, setVoucher] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    setError(null);
    try {setVoucher(((await getVoucher(id)).voucher ?? {}) as Record<string, unknown>);} catch (e) {setError((e as Error).message);}
    setBusy(false);
  };
  if (voucher && tripFacts(voucher).length) {return <Card><Text variant="title">Voucher</Text><Facts details={voucher} /></Card>;}
  return (
    <>
      {error ? <Text color="bad">{error}</Text> : voucher ? <Text color="muted" center>The voucher is not ready yet.</Text> : null}
      <Button label="Show voucher" icon="receipt" loading={busy} onPress={load} />
    </>
  );
};

export const TripScreen = ({navigation, route}: ScreenProps<'Trip'>) => {
  const {id, trip: given} = route.params;
  const orderId = route.params.orderId ?? id;
  const {trip, error, busy, load} = useTrip(id, given);
  const order = useAppSelector(selectOrder(orderId));
  const payment = order ? <Button variant="ghost" label="Payment details" onPress={() => navigation.navigate('OrderDetails', {id: orderId, plain: true})} /> : null;
  if (!trip) {
    return (
      <ScreenLayout title="Trip" onBack={() => navigation.goBack()}>
        {error ? <><ErrorState title="Could not load this trip" text={error} onRetry={load} />{payment}</> : <Skeleton height={size.hero} />}
      </ScreenLayout>
    );
  }
  const {status} = trip;
  const [label, tone] = TRIP_LABEL[status];
  const support = status === 'queued' || status === 'pending' || status === 'unknown';
  const booked = status === 'confirmed';
  const refund = status === 'cancelled' ? refundTo(trip) : undefined;
  const payable = status === 'draft' && (trip.expiresAt ?? 0) > Date.now();
  return (
    <ScreenLayout title="Trip" onBack={() => navigation.goBack()} onRefresh={load} refreshing={busy}>
      <Card>
        <Text variant="title" raw>{trip.title}</Text>
        <Text variant="big">{money(trip.amount)}</Text>
        <Badge label={label} tone={tone} />
        {NOTE[status] ? <Text color="muted">{NOTE[status]}</Text> : null}
        {status === 'draft' && !payable ? <Text color="muted">{messages.travelExpired}</Text> : null}
        {trip.pnr ? <Row label="PNR" value={trip.pnr} /> : null}
        {trip.confirmationNumber ? <Row label="Confirmation number" value={trip.confirmationNumber} /> : null}
        {status === 'cancelled' && trip.refundAmount !== null ? <Row label="Refund" value={money(trip.refundAmount)} tone="good" /> : null}
        {refund ? <Text color="muted">{REFUND_NOTE[refund]}</Text> : null}
        <Facts details={trip.details} />
        <Row label="Trip ID" value={trip.id} />
      </Card>
      {error ? <Text color="bad">{error}</Text> : null}
      {payable ? <Button label={`PAY ${money(trip.amount)}`} disabled={busy} onPress={() => navigation.replace('TravelReview', {trip})} /> : null}
      {status === 'failed' || (status === 'draft' && !payable) ? <Button label="Search again" onPress={searchAgain} /> : null}
      {refund === 'wallet' ? <Button label="Open wallet" icon="wallet" onPress={() => navigation.navigate('Wallet')} /> : null}
      {booked && trip.type === 'hotel' ? <><Voucher id={trip.id} /><HotelTerms trip={trip} /></> : null}
      {booked && trip.type === 'hotel' && trip.canCancel ? <Button variant="ghost" label="Cancel booking" disabled={busy} onPress={() => navigation.navigate('CancelTrip', {trip})} /> : null}
      {booked && trip.type !== 'hotel' ? <Text color="muted" center>{messages.travelSupportCancel}</Text> : null}
      {support || (booked && trip.type !== 'hotel') ? <Button variant="ghost" label="Contact support" onPress={() => navigation.navigate('Help')} /> : null}
      {payment}
    </ScreenLayout>
  );
};

export const CancelTripSheet = ({navigation, route}: ScreenProps<'CancelTrip'>) => {
  const {trip} = route.params;
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {await cancelTrip(trip.id);} catch (e) {
      // Without an answer it may have worked. The trip behind this sheet is read again, and shows what happened.
      if (!isUnclear(e)) {setError((e as Error).message); setBusy(false); return;}
      toast(messages.travelCancelUnknown);
    }
    dispatch(syncAfterPayment());
    // The phone's back button may have closed this sheet already.
    if (navigation.isFocused()) {navigation.goBack();}
  };
  const close = () => {if (!busy) {navigation.goBack();}};
  return (
    <SheetLayout onClose={close}>
      <Text variant="h3">Cancel this booking?</Text>
      <Text raw>{trip.title}</Text>
      <CancellationTerms trip={trip} />
      <Text color="muted">{messages.travelRefundLater}</Text>
      <Text color="muted">{messages.travelRefundWhere}</Text>
      <Text color="muted">{messages.travelCoinsBack}</Text>
      {error ? <Text color="bad">{error}</Text> : null}
      <Button label="Keep my booking" disabled={busy} onPress={close} />
      <Button variant="ghost" label="Yes, cancel it" loading={busy} onPress={cancel} />
    </SheetLayout>
  );
};

const keyOf = (t: Trip) => t.id;
const TripRow = memo(({item: t, onOpen}: {item: Trip; onOpen: (t: Trip) => void}) => {
  const [label, tone] = TRIP_LABEL[t.status];
  return (
    <Card>
      <ListItem icon={TRAVEL_ICON[t.type]} tone="sky" title={t.title} sub={money(t.amount)} right={<Badge label={label} tone={tone} />} onPress={() => onOpen(t)} />
    </Card>
  );
});
export const MyTripsScreen = ({navigation}: ScreenProps<'MyTrips'>) => {
  const t = useT();
  const {items, more, busy, error, loadMore, retry} = usePages(getTrips, TRIPS_PAGE);
  const open = useCallback((trip: Trip) => navigation.navigate('Trip', {id: trip.id, trip}), [navigation]);
  const row = useCallback(({item}: {item: Trip}) => <TripRow item={item} onOpen={open} />, [open]);
  return (
    <ListLayout title={t('My trips')} onBack={() => navigation.goBack()} data={items ?? []} keyOf={keyOf} renderItem={row} gap="md"
      empty={items ? <EmptyState text="No trips yet." /> : error ? undefined : <Skeleton />}
      after={error ? <ErrorState title="Could not load your trips" text={error} onRetry={retry} /> : more ? <Button variant="link" label="Show more" loading={busy} onPress={loadMore} /> : null} />
  );
};
