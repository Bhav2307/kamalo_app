/** Travel: what is sent and read, and what the payment sheet does when a fare is gone, refunded or still being booked. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {statusOf} from '../components/organisms/TransactionList';
import {isConfirming} from '../features/orders/selectors';
import {pay, resumePayments} from '../features/orders/thunks';
import {toNotice, toTransaction} from '../features/sync/mappers';
import {syncFromServer} from '../features/sync/thunks';
import * as travel from '../features/travel/api';
import {HOLD_MS, holdEnd, isPaidTrip} from '../features/travel/rules';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import type {PayRequest} from '../types/models';
import {messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const flush = async (ms = 50) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const textOf = (tree: Tree) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const can = (tree: Tree, label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
const press = async (tree: Tree, label: string) => {
  const hits = can(tree, label);
  if (!hits.length) {throw new Error(`Nothing to press: ${label}. On screen: ${textOf(tree)}`);}
  await act(async () => {hits[hits.length - 1].props.onPress({});});
  await flush(5000);
};

const CONFIRM = 'POST /v1/payments/confirm';
const EXPIRED = 'This fare has expired or is already paid. Search again. Your money is being returned.';
const request: PayRequest = {kind: 'travel', title: 'DEL to BOM', brand: null, amount: 4599, coins: 460, noCoins: true, server: {purpose: 'travel', travel_id: 'TR1'}};
const contact = {email: 'a@b.in', mobile: '9876543210'};
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
const count = (path: string) => server.seen.filter(c => c.path === path).length;
const bodyOf = (path: string) => server.seen.filter(c => c.path === path).pop()!.body;
const order = (o: object = {}) => server.order({id: 'TX9', kind: 'travel', title: 'DEL to BOM', brand: null, amount: 4599, coins: 460, has_code: false, ...o});
const trip = (status: string) => {server.answers['GET /v1/travel/bookings/TR1'] = () => [200, {travel_id: 'TR1', type: 'flight', status, amount: 4599}];};
const withRazorpay = () => {
  server.answers['POST /v1/payments/intents'] = () => [201, {intent_id: 'PI1', total: 4599, razorpay: {key_id: 'k', order_id: 'o', amount: 459900, currency: 'INR'}}];
};
const refundedConfirm = (status = 'refunded') => {
  withRazorpay();
  server.answers[CONFIRM] = () => [402, {status: 'FAILED', refund: 'AUTO_INITIATED', coins_credited: 0, order: order({status})}, EXPIRED];
  // The app reads the list again after a payment, and the order is in it.
  server.answers['GET /v1/orders/transactions'] = () => [200, {items: [order({status})]}];
};
const buy = () => store.dispatch(pay({request, method: 'UPI', useCoins: false}));
const openPayment = async (): Promise<Tree> => {
  let tree!: Tree;
  await act(async () => {
    tree = TestRenderer.create(
      <Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>,
    );
  });
  await flush();
  await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)('Payment', {request});});
  await flush(500);
  return tree;
};

beforeEach(async () => {
  jest.useFakeTimers();
  server = createBackend();
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(syncFromServer());
  server.answers['POST /v1/payments/quote'] = () => [200, {amount: 4599, total: 4599, coins_to_earn: 460, methods: [{id: 'upi', label: 'UPI'}, {id: 'wallet', label: 'KAMALO Wallet'}]}];
});
afterEach(() => {jest.useRealTimers();});
afterAll(() => {setFetch(null); setTokenProvider(() => null);});

describe('search and booking', () => {
  it('searches flights for adults only, and drops what cannot be booked', async () => {
    server.answers['POST /v1/travel/flights/search'] = () => [200, {search_id: 'TS1', items: [{result_id: 'F1', airline: 'IndiGo', price: 4599}, {result_id: 'F2', price: 0}, {price: 100}]}];
    const res = await travel.searchFlights({origin: 'DEL', destination: 'BOM', departDate: '2027-01-20', adults: 2, cabinClass: 'Economy'});
    expect(bodyOf('/v1/travel/flights/search')).toEqual({origin: 'DEL', destination: 'BOM', depart_date: '2027-01-20', adults: 2, children: 0, infants: 0, cabin_class: 'Economy'});
    expect([res.searchId, res.items.map(f => f.id)]).toEqual(['TS1', ['F1']]);
  });
  it('sends flight passengers with the codes of the server', async () => {
    server.answers['POST /v1/travel/flights/book'] = () => [201, {travel_id: 'TR1', type: 'flight', status: 'draft', amount: 4650, coins_to_earn: 465}];
    const t = await travel.bookFlight('TS1', 'F1', contact, [{title: 'Ms', firstName: 'Asha', lastName: 'Rao', gender: 'Female'}]);
    expect(bodyOf('/v1/travel/flights/book')).toEqual({search_id: 'TS1', result_id: 'F1', ...contact, passengers: [{title: 'Ms', first_name: 'Asha', last_name: 'Rao', pax_type: 1, gender: 2}]});
    expect(t).toMatchObject({id: 'TR1', status: 'draft', amount: 4650, coinsToEarn: 465, expiresAt: Date.now() + HOLD_MS.flight});
  });
  it('puts an adult first in a hotel booking and sends no age', async () => {
    server.answers['POST /v1/travel/hotels/book'] = () => [201, {travel_id: 'TR2', type: 'hotel', status: 'draft', amount: 4800, trip: {supplements: ['x']}}];
    const guest = {title: 'Mr', firstName: 'A', lastName: 'B'} as const;
    const t = await travel.bookHotel('TS1', 'O1', contact, [{...guest, title: 'Mstr', type: 'Child'}, {...guest, type: 'Adult'}]);
    expect(bodyOf('/v1/travel/hotels/book').guests).toEqual([{title: 'Mr', first_name: 'A', last_name: 'B', type: 'Adult'}, {title: 'Mstr', first_name: 'A', last_name: 'B', type: 'Child'}]);
    expect(t.details).toEqual({supplements: ['x']});
  });
  it('reads the seats of a bus and books them', async () => {
    server.answers['POST /v1/travel/buses/seats'] = () => [200, {seats: [{no: 'B1', row: 1, col: 2, deck: 'lower', fare: 900, available: true, ladies: true}, {no: 'B2', available: true}], boardingPoints: [{id: 1, name: 'Gate', time: '21:00'}]}];
    server.answers['POST /v1/travel/buses/book'] = () => [201, {travel_id: 'TR3', type: 'bus', status: 'draft', amount: 900}];
    const map = await travel.getSeats('TS1', 'B');
    expect(map.seats.map(s => [s.no, s.available, s.ladies])).toEqual([['B1', true, true], ['B2', false, false]]); // no fare, so not for sale
    expect(map.boarding).toEqual([{id: '1', name: 'Gate', time: '21:00'}]);
    const passengers = [{seat: 'B1', name: 'Asha Rao', age: 30, gender: 'Female' as const}];
    await travel.bookBus('TS1', 'B', {boardingId: '1', droppingId: '2'}, contact, passengers);
    expect(bodyOf('/v1/travel/buses/book')).toEqual({search_id: 'TS1', trip_id: 'B', boarding_id: '1', dropping_id: '2', ...contact, passengers});
  });
  it('keeps the time left of a price within the limits when the clock of the phone is wrong', () => {
    expect(holdEnd('flight', 60000, 0)).toBe(60000);
    expect(holdEnd('flight', -5, 0)).toBe(HOLD_MS.flight);
    expect(holdEnd('hotel', HOLD_MS.flight, 0)).toBe(HOLD_MS.hotel);
  });
  it('never calls a status it does not know unpaid', () => {
    expect((['draft', 'failed', 'queued', 'cancelled', 'unknown'] as const).map(isPaidTrip)).toEqual([false, false, true, true, undefined]);
  });
});

describe('travel orders and notifications', () => {
  it('does not show an unknown status as paid', () => {
    const tx = toTransaction(order({status: 'on_hold'}));
    expect([tx.kind, tx.status, isConfirming(tx), statusOf(tx)[0]]).toEqual(['travel', 'checking', true, 'Confirming']);
    expect(toTransaction(order({kind: 'bill', status: 'on_hold'})).status).toBe('success'); // as before
  });
  it('calls a refund started, not done', () => {
    expect(statusOf(toTransaction(order({status: 'refunded'})))[0]).toBe('Refund started');
    expect(statusOf(toTransaction(order({kind: 'bill', status: 'refunded'})))[0]).toBe('Refunded');
  });
  it('opens the order of a travel notification', () => {
    const n = toNotice({id: 'N1', cat: 'payments', title: 't', body: 'b', read: false, at: '2027-01-01T00:00:00Z', target: {screen: 'order', ref: 'TX9'}});
    expect(n.link).toEqual({screen: 'OrderDetails', params: {id: 'TX9'}});
  });
});

describe('paying for a trip', () => {
  it('reads the result from the trip when the provider status is missing', async () => {
    for (const [travel_status, provider, ok] of [['confirmed', 'success', true], ['queued', 'pending', true], [undefined, 'pending', true], ['failed', 'failed', false]] as const) {
      server.answers[CONFIRM] = () => [200, {status: 'SUCCESS', travel_id: 'TR1', travel_status, order: order(), coins_credited: 460}];
      expect((await buy()).payload).toMatchObject({ok, provider, coins: ok ? 460 : 0});
    }
  });
  it('shows the reason and the refund when the fare expired during checkout', async () => {
    refundedConfirm();
    trip('failed');
    const tree = await openPayment();
    await press(tree, 'PAY ₹4,599');
    expect(textOf(tree)).toContain(EXPIRED);
    expect(can(tree, 'Retry')).toHaveLength(0);
    expect(can(tree, 'Search again').length).toBeGreaterThan(0);
    expect(store.getState().orders.pending).toEqual([]);
    await press(tree, 'Track refund');
    expect(textOf(tree)).toContain('Refund started');
    expect(textOf(tree)).not.toContain('Refund credited');
    act(() => {tree.unmount();});
  });
  it('says so when support has to complete the refund', async () => {
    refundedConfirm('refund_pending');
    trip('failed');
    const tree = await openPayment();
    await press(tree, 'PAY ₹4,599');
    await press(tree, 'Track refund');
    expect(textOf(tree)).toContain('Support is completing your refund');
    expect(can(tree, 'Contact support').length).toBeGreaterThan(0);
    act(() => {tree.unmount();});
  });
  it.each([['confirmed', messages.travelPaid], ['something_new', messages.travelUnknown]])('does not offer to book again when the trip is %s', async (status, text) => {
    refundedConfirm();
    trip(status);
    const tree = await openPayment();
    await press(tree, 'PAY ₹4,599');
    expect(textOf(tree)).toContain(text);
    expect([can(tree, 'Search again').length, can(tree, 'Retry').length]).toEqual([0, 0]);
    act(() => {tree.unmount();});
  });
  it('lets the user try again when only the payment failed', async () => {
    withRazorpay();
    server.answers[CONFIRM] = () => [402, {status: 'FAILED', order: order({status: 'failed'})}, 'The bank said no'];
    const tree = await openPayment();
    await press(tree, 'PAY ₹4,599');
    expect(textOf(tree)).toContain('The bank said no');
    expect([can(tree, 'Retry').length > 0, can(tree, 'Track refund').length]).toEqual([true, 0]);
    act(() => {tree.unmount();});
  });
  it('takes 409 without Razorpay as final: nothing was charged', async () => {
    server.answers[CONFIRM] = () => [409, {}, 'This fare has expired'];
    trip('draft');
    const tree = await openPayment();
    await press(tree, 'PAY ₹4,599');
    expect(count('/v1/payments/confirm')).toBe(1);
    expect(can(tree, 'Search again').length).toBeGreaterThan(0);
    expect(can(tree, 'Track refund')).toHaveLength(0);
    act(() => {tree.unmount();});
  });
  it.each(['quote', 'intents'])('offers a new search when the fare has expired at /%s', async step => {
    server.answers[`POST /v1/payments/${step}`] = () => [410, {}, 'The fare expired'];
    trip('draft');
    const tree = await openPayment();
    if (step === 'intents') {await press(tree, 'PAY ₹4,599');}
    expect(textOf(tree)).toContain('The fare expired');
    expect(can(tree, 'Search again').length).toBeGreaterThan(0);
    expect(can(tree, 'Try again')).toHaveLength(0);
    act(() => {tree.unmount();});
  });
  it('asks not to pay again while the booking is pending', async () => {
    server.answers[CONFIRM] = () => [200, {status: 'SUCCESS', travel_status: 'pending', provider_status: 'pending', order: order({provider_status: 'pending'})}];
    const tree = await openPayment();
    await press(tree, 'PAY ₹4,599');
    expect(textOf(tree)).toContain(messages.travelPending);
    expect(can(tree, 'Retry')).toHaveLength(0);
    act(() => {tree.unmount();});
  });
  it('keeps an unconfirmed trip payment and settles it later', async () => {
    withRazorpay();
    server.answers[CONFIRM] = () => [503, {}, 'down'];
    await buy();
    expect(store.getState().orders.pending).toMatchObject([{intentId: 'PI1', travel: true}]);
    refundedConfirm();
    await store.dispatch(resumePayments());
    expect(store.getState().orders.pending).toEqual([]);
    expect(store.getState().orders.items.find(o => o.id === 'TX9')).toMatchObject({kind: 'travel', status: 'refunded'});
  });
});
