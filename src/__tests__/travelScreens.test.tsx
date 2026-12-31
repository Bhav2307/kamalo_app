/** Travel screens: the fixed price, the state of a trip, and that a paid trip never offers to be paid again. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {ordersActions} from '../features/orders/slice';
import {toTransaction} from '../features/sync/mappers';
import {syncFromServer} from '../features/sync/thunks';
import {policyLines, readable, tripFacts} from '../features/travel/details';
import type {Trip} from '../features/travel/types';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {translate} from '../utils/i18n';
import {messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const URL = '/v1/travel/bookings/TR1';
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: Tree;
const flush = async (ms = 50) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
/** Only the screen on top, because the ones below stay mounted. */
const top = () => navigationRef.getCurrentRoute()!.name;
const names = () => navigationRef.getRootState()!.routes.map(r => r.name);
const text = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const can = (label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function' && !n.props.disabled);
const press = async (label: string) => {
  const hits = can(label);
  if (!hits.length) {throw new Error(`Nothing to press: ${label}. On screen: ${text()}`);}
  await act(async () => {hits[hits.length - 1].props.onPress({});});
  await flush(500);
};
const go = async (name: string, params?: object) => {
  await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);});
  await flush(500);
};
const back = async () => {await act(async () => {navigationRef.goBack();}); await flush(500);};
const count = (path: string) => server.seen.filter(c => c.path === path).length;

const raw = (o: object = {}) => ({travel_id: 'TR1', type: 'hotel', status: 'draft', title: 'Hotel Lake', amount: 4800, coins_to_earn: 2400, can_cancel: false, ...o});
const answer = (o: object = {}) => {server.answers[`GET ${URL}`] = () => [200, raw(o)];};
const trip = (o: Partial<Trip> = {}): Trip => ({
  id: 'TR1', type: 'hotel', status: 'draft', title: 'Hotel Lake', amount: 4800, expiresAt: Date.now() + 180000, coinsToEarn: 2400, canCancel: false, pnr: '', confirmationNumber: '',
  refundAmount: null, voucher: null, details: {cancellation_policies: [{ChargeType: 'Percentage', CancellationCharge: 100}], rate_conditions: ['<p>No &amp; pets</p>'], supplements: [[{Description: 'City tax', Price: 250}]]}, ...o,
});
const order = (o: object = {}) => server.order({id: 'TX9', kind: 'travel', title: 'Hotel Lake', brand: null, amount: 4800, coins: 2400, has_code: false, ...o});

beforeEach(async () => {
  jest.useFakeTimers();
  server = createBackend();
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(syncFromServer());
  server.answers['POST /v1/payments/quote'] = () => [200, {amount: 4800, total: 4800, methods: [{id: 'upi', label: 'UPI'}]}];
  // Login is a light screen: the animations of Home would run through every simulated minute.
  await act(async () => {
    tree = TestRenderer.create(
      <Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Login" /></NavigationContainer></SafeAreaProvider></Provider>,
    );
  });
  await flush();
});
afterEach(() => {act(() => {tree.unmount();}); jest.useRealTimers();});
afterAll(() => {setFetch(null); setTokenProvider(() => null);});

describe('what the provider sent', () => {
  it('shows every value of terms whose shape is not known, without HTML', () => {
    expect(readable([{from_date: '2027-01-18', ChargeType: 'Fixed', CancellationCharge: 0}])).toEqual(['From date: 2027-01-18 · Charge type: Fixed · Cancellation charge: 0']);
    expect(readable(['<b>A</b>&nbsp;B', '', null])).toEqual(['A B']);
    expect(readable({room: {tax: {Price: 5}}})).toEqual(['Room: Tax: Price: 5']);
    expect(readable(undefined)).toEqual([]);
  });
  // The samples of the backend team.
  it('reads a flight, without the price of the search', () => {
    expect(tripFacts({airline: 'IndiGo', airlineCode: '6E', flightNo: '6E 2145', origin: 'DEL', destination: 'BOM', depTime: '2027-01-20T06:10:00', arrTime: '2027-01-20T08:25:00', durationMin: 135, stops: 0, price: 4599,
      fareName: 'SAVER', refundable: false, seatsLeft: 9, cabinBaggage: '7 KG', checkinBaggage: '15 KG', passengers: ['Mr Test Guest']})).toEqual([
      ['Airline', 'IndiGo'], ['Flight', '6E 2145'], ['Flying from', 'DEL'], ['Flying to', 'BOM'], ['Departure', '20 Jan, 6:10 am'], ['Arrival', '20 Jan, 8:25 am'],
      ['Fare type', 'SAVER'], ['Refundable', 'No'], ['Cabin baggage', '7 KG'], ['Check-in baggage', '15 KG'], ['Passengers', 'Mr Test Guest']]);
  });
  it('reads a bus, and knows when it arrives the next day', () => {
    const bus = {operator: 'UAT Travels', busType: 'AC Sleeper (2+1)', date: '2027-01-20', departure: '21:30', arrival: '05:45', boarding: 'Central Bus Stand', dropping: 'City Center', passengers: ['Asha Test · seat A1']};
    expect(tripFacts(bus)).toEqual([['Operator', 'UAT Travels'], ['Bus type', 'AC Sleeper (2+1)'], ['Travel date', '20 Jan 2027'], ['Departure', '21:30'], ['Arrival', '05:45 (next day)'],
      ['Boarding point', 'Central Bus Stand'], ['Dropping point', 'City Center'], ['Passengers', 'Asha Test · seat A1']]);
    expect(tripFacts({...bus, departure: '05:00'})).toContainEqual(['Arrival', '05:45']);
  });
  it('writes the cancellation charges as sentences, and hides nothing it does not know', () => {
    const step = {FromDate: '2027-01-05 00:00:00', ChargeType: 'Percentage', CancellationCharge: 0};
    expect(policyLines([step, {...step, FromDate: '2027-01-06 00:00:00', CancellationCharge: 100}])).toEqual(['Cancel from 5 Jan 2027, 12:00 am: no charge', 'Cancel from 6 Jan 2027, 12:00 am: 100% charge']);
    expect(policyLines([{...step, ChargeType: 'Fixed', CancellationCharge: 500}])).toEqual(['From date: 2027-01-05 00:00:00 · Charge type: Fixed · Cancellation charge: 500']);
    expect(policyLines([{...step, ChargeType: 'Fixed', CancellationCharge: 500}])[0]).not.toMatch(/[%₹]/);
    expect(policyLines([{...step, Note: 'Peak season'}])[0]).toContain('Note: Peak season');
    expect(policyLines(undefined)).toEqual([]);
    expect(translate('Cancel from 6 Jan 2027, 12:00 am: 100% charge', 'hi')).toContain('100% शुल्क');
  });
});

describe('review', () => {
  it('shows the terms, the Coins and the time left before the Pay button', async () => {
    await go('TravelReview', {trip: trip()});
    for (const part of ['City tax', 'Cancellation charge: 100', 'No & pets', '₹4,800', '2,400', 'Price held for ']) {expect(text()).toContain(part);}
    await press('PAY ₹4,800');
    expect(top()).toBe('Payment');
    expect(server.seen.find(c => c.path === '/v1/payments/quote')!.body).toEqual({purpose: 'travel', travel_id: 'TR1'});
  });
  it('takes the Pay button away when the time is over', async () => {
    await go('TravelReview', {trip: trip()});
    await flush(181000);
    expect(text()).toContain(messages.travelExpired);
    expect(can('PAY ₹4,800')).toHaveLength(0);
    expect(can('Search again').length).toBeGreaterThan(0);
  });
  it('moves to the trip when it was paid meanwhile', async () => {
    await go('TravelReview', {trip: trip()});
    await press('PAY ₹4,800');
    answer({status: 'pending'});
    await back();
    expect(names()).toEqual(['Login', 'Trip']);
  });
  it('offers no Pay button while it cannot tell whether the trip is paid', async () => {
    await go('TravelReview', {trip: trip()});
    await press('PAY ₹4,800');
    server.answers[`GET ${URL}`] = () => [503, {}, 'down'];
    await back();
    expect(text()).toContain(messages.travelRecheck);
    expect(can('PAY ₹4,800')).toHaveLength(0);
    answer();
    await press('Retry');
    expect(can('PAY ₹4,800').length).toBeGreaterThan(0);
  });
  it('leaves nothing to pay behind the trip after a payment', async () => {
    server.answers['POST /v1/payments/confirm'] = () => [200, {status: 'SUCCESS', travel_status: 'confirmed', order: order(), coins_credited: 2400}];
    answer({status: 'confirmed', confirmation_number: 'C77'});
    await go('TravelReview', {trip: trip()});
    await press('PAY ₹4,800');
    await press('PAY ₹4,800');
    await press('View trip');
    expect(names()).toEqual(['Login', 'Trip']);
    expect(text()).toContain('C77');
  });
  it('goes back past the review when the fare has expired', async () => {
    server.answers['POST /v1/payments/quote'] = () => [410, {}, 'The fare expired'];
    answer();
    await go('TravelReview', {trip: trip()});
    await press('PAY ₹4,800');
    await press('Search again');
    expect(names()).toEqual(['Login', 'Travel']);
  });
});

describe('trip', () => {
  it('asks again every two minutes while it waits, and stops at the result', async () => {
    answer({type: 'flight', status: 'pending'});
    await go('Trip', {id: 'TR1'});
    expect(count(URL)).toBe(1);
    expect(text()).toContain(messages.travelWaiting);
    expect([can('PAY ₹4,800').length, can('Contact support').length > 0]).toEqual([0, true]);
    await flush(119000);
    expect(count(URL)).toBe(1);
    const wallet = count('/v1/wallet');
    answer({type: 'flight', status: 'confirmed', pnr: 'ABC123'});
    await flush(2000);
    expect(count(URL)).toBe(2);
    expect(text()).toContain('ABC123');
    expect(count('/v1/wallet')).toBeGreaterThan(wallet);
    await flush(125000);
    expect(count(URL)).toBe(2);
  });
  it('stops asking when the user leaves', async () => {
    answer({status: 'queued'});
    await go('Trip', {id: 'TR1'});
    await back();
    await flush(125000);
    expect(count(URL)).toBe(1);
  });
  it.each([['failed', messages.travelFailed], ['cancelling', messages.travelCancelling], ['brand_new', messages.travelStatus]])('offers nothing to pay or cancel when it is %s', async (status, note) => {
    answer({status, can_cancel: true});
    await go('Trip', {id: 'TR1'});
    expect(text()).toContain(note);
    expect([can('PAY ₹4,800').length, can('Cancel booking').length]).toEqual([0, 0]);
  });
  it('sends flights and buses to support to cancel', async () => {
    answer({type: 'bus', status: 'confirmed', can_cancel: true});
    await go('Trip', {id: 'TR1'});
    expect(text()).toContain(messages.travelSupportCancel);
    expect([can('Cancel booking').length, can('Show voucher').length]).toEqual([0, 0]);
  });
  it('shows the voucher and cancels a hotel only after asking', async () => {
    answer({status: 'confirmed', can_cancel: true, trip: {cancellation_policies: [{charge: 100}]}});
    server.answers[`GET ${URL}/voucher`] = () => [200, raw({status: 'confirmed', voucher: {hotel_code: '1000001', hotel_name: 'UAT Grand Residency, Delhi', room_names: ['Deluxe Room'], check_in: '2027-01-07', guests: [{title: 'Mr', first_name: 'Test', last_name: 'Guest', type: 'Adult'}], hotel_confirmation_number: 'HCN923775', invoice_number: 'UATINV923775', supplements: []}})];
    server.answers[`POST ${URL}/cancel`] = () => {answer({status: 'cancelled', refund_amount: 4000}); return [200, {}];};
    await go('Trip', {id: 'TR1'});
    await press('Show voucher');
    for (const part of ['HCN923775', 'UATINV923775', 'Deluxe Room', '7 Jan 2027', 'Mr Test Guest']) {expect(text()).toContain(part);}
    expect(text()).not.toContain('1000001');
    await press('Cancel booking');
    expect(text()).toContain(messages.travelRefundLater);
    expect(text()).toContain(messages.travelRefundWhere);
    expect(text()).toContain(messages.travelCoinsBack);
    expect(count(`${URL}/cancel`)).toBe(0);
    await press('Yes, cancel it');
    expect([top(), count(`${URL}/cancel`)]).toEqual(['Trip', 1]);
    expect(text()).toContain('₹4,000');
  });
  it.each([[4000, messages.travelRefundWallet, true], [4800, messages.travelRefundSource, false], [0, messages.travelRefundNone, false]])('says where a refund of %s goes', async (refund_amount, note, wallet) => {
    answer({status: 'cancelled', refund_amount});
    await go('Trip', {id: 'TR1'});
    expect(text()).toContain(note);
    expect(can('Open wallet').length > 0).toBe(wallet);
  });
  it('promises nothing about a refund until its amount is known', async () => {
    answer({status: 'cancelled'});
    await go('Trip', {id: 'TR1'});
    for (const note of [messages.travelRefundWallet, messages.travelRefundSource, messages.travelRefundNone]) {expect(text()).not.toContain(note);}
  });
  it('does not name the payment method as the place of a trip refund', async () => {
    store.dispatch(ordersActions.upsert(toTransaction(order({status: 'refunded', method: 'Netbanking'}))));
    await go('RefundStatus', {id: 'TX9'});
    expect(text()).toContain(messages.travelRefundWhere);
    expect(text()).not.toContain('Netbanking');
  });
  it('keeps the sheet open with the reason when the cancellation is refused', async () => {
    answer({status: 'confirmed', can_cancel: true});
    server.answers[`POST ${URL}/cancel`] = () => [422, {}, 'Too late to cancel'];
    await go('Trip', {id: 'TR1'});
    await press('Cancel booking');
    await press('Yes, cancel it');
    expect(top()).toBe('CancelTrip');
    expect(text()).toContain('Too late to cancel');
  });
  it('lets an unpaid trip be paid', async () => {
    answer({expires_at: new Date(Date.now() + 100000).toISOString()});
    await go('Trip', {id: 'TR1'});
    await press('PAY ₹4,800');
    expect(names()).toEqual(['Login', 'TravelReview']);
  });
});

describe('orders and My trips', () => {
  it('opens the trip from a travel order, and the payment from the trip', async () => {
    store.dispatch(ordersActions.upsert(toTransaction(order())));
    server.answers['GET /v1/travel/bookings/TX9'] = () => [200, raw({status: 'confirmed'})];
    await go('OrderDetails', {id: 'TX9'});
    expect(names()).toEqual(['Login', 'Trip']);
    await press('Payment details');
    expect(top()).toBe('OrderDetails');
    expect(text()).toContain('TX9');
  });
  it('still shows the payment of an order that has no trip', async () => {
    store.dispatch(ordersActions.upsert(toTransaction(order({status: 'refunded'}))));
    await go('Trip', {id: 'TX9'});
    expect(text()).toContain('Could not load this trip');
    expect(can('Payment details').length).toBeGreaterThan(0);
  });
  it('lists the trips and opens one', async () => {
    server.answers['GET /v1/travel/bookings'] = () => [200, {items: [raw({status: 'confirmed'}), raw({travel_id: 'TR2', type: 'bus', title: 'Pune bus', status: 'cancelled'})]}];
    answer({status: 'confirmed'});
    await go('MyTrips');
    expect(text()).toContain('Pune bus');
    expect(text()).toContain('Booked');
    await press('Hotel Lake');
    expect(top()).toBe('Trip');
  });
  it('says so when there are no trips, and when they could not be loaded', async () => {
    server.answers['GET /v1/travel/bookings'] = () => [200, {items: []}];
    await go('MyTrips');
    expect(text()).toContain('No trips yet.');
    await back();
    server.answers['GET /v1/travel/bookings'] = () => [503, {}, 'down'];
    await go('MyTrips');
    expect(text()).toContain('Could not load your trips');
  });
});
