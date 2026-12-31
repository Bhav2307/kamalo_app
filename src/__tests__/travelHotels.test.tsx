/** Hotels from the travel home to the payment: dates, ages of children, rooms and guests. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {ChipRow} from '../components/molecules';
import {DateTimeField} from '../components/organisms/DateTimePicker';
import {syncFromServer} from '../features/sync/thunks';
import {SEARCH_MS} from '../features/travel/flights';
import {arrangeHotels, nights} from '../features/travel/hotels';
import type {Hotel} from '../features/travel/types';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {isoDate} from '../utils/format';
import {messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer;
const flush = async (ms = 50) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const names = () => navigationRef.getRootState()!.routes.map(r => r.name);
const text = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const can = (label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function' && !n.props.disabled);
const press = async (label: string) => {
  const hits = can(label);
  if (!hits.length) {throw new Error(`Nothing to press: ${label}. On screen: ${text()}`);}
  await act(async () => {hits[hits.length - 1].props.onPress({});});
  await flush(500);
};
/** Chips have no label of their own. */
const chip = async (label: string, at = 0) => {
  const hits = tree.root.findAll(n => n.props.label === label && typeof n.props.onPress === 'function' && 'on' in n.props);
  await act(async () => {hits[at].props.onPress();});
  await flush();
};
const type = async (label: string, value: string) => {
  const hits = tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function');
  if (!hits.length) {throw new Error(`No field: ${label}`);}
  await act(async () => {hits[hits.length - 1].props.onChangeText(value);});
};
const bodies = (path: string) => server.seen.filter(c => c.path === path).map(c => c.body);
const SEARCH = '/v1/travel/hotels/search';
const BOOK = '/v1/travel/hotels/book';
const policy = [{FromDate: '2027-01-05 00:00:00', ChargeType: 'Percentage', CancellationCharge: 100}];
const offer = (id: string, price: number, refundable = false) => ({offer_id: id, room_names: [`Room ${id}`], price, tax: 100, refundable, cancellation_policies: policy});
const hotels = [{hotel_code: 'H1', hotel_name: 'Lake Inn', min_price: 4800, offers: [offer('O1', 4800), offer('O2', 6000, true)]}, {hotel_code: 'H2', hotel_name: 'Airport Stay', min_price: 3000, offers: [offer('O3', 3000)]}, {hotel_code: 'H3', hotel_name: 'No Rooms', offers: []}];
const day = (n: number) => {const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);};
const setDay = async (label: string, d: Date) => {await act(async () => {tree.root.findAllByType(DateTimeField).find(f => f.props.label === label)!.props.onChange(d);});};
/** Rows of numbers look alike, so one is found by its place: 0 adults, 1 children, 2 the age of the first child. */
const number = async (row: number, value: string) => {
  const rows = tree.root.findAllByType(ChipRow);
  await act(async () => {rows[row].props.onChange(value);});
};
/** From the travel home to the search form, with a city and two nights. */
const form = async () => {
  await act(async () => {navigationRef.navigate('Travel');});
  await flush(500);
  await press('Hotels');
  await press('City');
  const bar = tree.root.findAll(n => n.props.placeholder === 'Search for a city' && typeof n.props.onChangeText === 'function');
  await act(async () => {bar[bar.length - 1].props.onChangeText('del');});
  await flush(500);
  await press('Delhi');
  await setDay('Check-in', day(20));
  await setDay('Check-out', day(22));
};
const search = async (adults = '1') => {await form(); await number(0, adults); await press('Search hotels');};
const toGuests = async (adults = '1') => {await search(adults); await press('Lake Inn'); await press('Choose room 1');};

beforeEach(async () => {
  jest.useFakeTimers();
  server = createBackend();
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(syncFromServer());
  server.answers['GET /v1/travel/hotels/cities'] = () => [200, [{city_id: 130443, city_name: 'Delhi'}]];
  server.answers[`POST ${SEARCH}`] = () => [200, {search_id: 'TS1', items: hotels}];
  server.answers[`POST ${BOOK}`] = () => [201, {travel_id: 'TR2', type: 'hotel', status: 'draft', title: 'Hotel · Lake Inn', amount: 4900, coins_to_earn: 2450, trip: {cancellation_policies: policy, supplements: [{name: 'City tax', amount: 50}]}}];
  await act(async () => {
    tree = TestRenderer.create(
      <Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Login" /></NavigationContainer></SafeAreaProvider></Provider>,
    );
  });
  await flush();
});
afterEach(() => {act(() => {tree.unmount();}); jest.useRealTimers();});
afterAll(() => {setFetch(null); setTokenProvider(() => null);});

describe('rules', () => {
  const list = hotels.slice(0, 2).map(h => ({code: h.hotel_code, name: h.hotel_name, minPrice: h.min_price, offers: h.offers.map(o => ({id: o.offer_id, price: o.price, refundable: o.refundable}))})) as unknown as Hotel[];
  it('sorts and filters, with the price of what is left', () => {
    const names1 = (...a: [Parameters<typeof arrangeHotels>[1], Parameters<typeof arrangeHotels>[2]]) => arrangeHotels(list, ...a).map(h => [h.name, h.minPrice]);
    expect(names1('Cheapest', {refundable: false, name: ''})).toEqual([['Airport Stay', 3000], ['Lake Inn', 4800]]);
    expect(names1('Cheapest', {refundable: true, name: ''})).toEqual([['Lake Inn', 6000]]);
    expect(names1('Name', {refundable: false, name: 'LAKE'})).toEqual([['Lake Inn', 4800]]);
  });
  it('counts the nights over the end of a month', () => {
    expect([nights('2027-01-31', '2027-02-01'), nights('2027-03-27', '2027-03-30')]).toEqual([1, 3]);
  });
});

describe('search', () => {
  it('needs a city, both dates and the age of each child', async () => {
    await act(async () => {navigationRef.navigate('HotelSearch');});
    await flush(500);
    await number(1, '1');
    await press('Search hotels');
    for (const m of [messages.hotelCity, messages.hotelCheckIn, messages.hotelCheckOut, messages.hotelAges]) {expect(text()).toContain(m);}
    expect(bodies(SEARCH)).toEqual([]);
  });
  it('sends the ages of the children, and hides a hotel without rooms', async () => {
    await form();
    await number(0, '2');
    await number(1, '1');
    await number(2, '7');
    await press('Search hotels');
    expect(bodies(SEARCH)).toEqual([{city_id: '130443', city_name: 'Delhi', check_in: isoDate(day(20)), check_out: isoDate(day(22)), adults: 2, children: 1, children_ages: [7]}]);
    expect([can('Lake Inn').length > 0, can('No Rooms').length]).toEqual([true, 0]);
    expect(text()).toContain('2 nights');
  });
  it('asks for the check-out again when it no longer fits', async () => {
    await form();
    await setDay('Check-in', day(25));
    await press('Search hotels');
    expect(text()).toContain(messages.hotelCheckOut);
    expect(bodies(SEARCH)).toEqual([]);
  });
  it('asks for the hotels again when the search is too old', async () => {
    await search();
    await flush(SEARCH_MS);
    await press('Lake Inn');
    expect(bodies(SEARCH)).toHaveLength(2);
    expect(names()).not.toContain('HotelOffers');
  });
});

describe('rooms and guests', () => {
  it('shows the price and the cancellation policy of each room', async () => {
    await search();
    await press('Lake Inn');
    for (const part of ['Room O1', '₹4,800', 'Room O2', '₹6,000', '100% charge']) {expect(text()).toContain(part);}
  });
  it('books adults first and children after them, without an age', async () => {
    await form();
    await number(0, '1');
    await number(1, '1');
    await number(2, '7');
    await press('Search hotels');
    await press('Lake Inn');
    await press('Choose room 1');
    expect(text()).toContain('Child 1 · age 7');
    await chip('Mr');
    await type('First name 1', 'Rahul');
    await type('Last name 1', 'Sharma');
    await chip('Master');
    await type('First name 2', 'Aarav');
    await type('Last name 2', 'Sharma');
    await type('Email', 'a@b.in');
    await press('Continue');
    expect(bodies(BOOK)).toEqual([{search_id: 'TS1', offer_id: 'O1', email: 'a@b.in', mobile: '9876543210',
      guests: [{title: 'Mr', first_name: 'Rahul', last_name: 'Sharma', type: 'Adult'}, {title: 'Mstr', first_name: 'Aarav', last_name: 'Sharma', type: 'Child'}]}]);
  });
  it('shows the terms and three minutes before the payment', async () => {
    await toGuests();
    await chip('Mr');
    await type('First name', 'Rahul');
    await type('Last name', 'Sharma');
    await type('Email', 'a@b.in');
    await press('Continue');
    expect(names().pop()).toBe('TravelReview');
    for (const part of ['Price held for ', 'Name: City tax', '100% charge']) {expect(text()).toContain(part);}
    expect(can('PAY ₹4,900').length).toBeGreaterThan(0);
    await flush(181000);
    expect(can('PAY ₹4,900')).toHaveLength(0);
    await press('Search again');
    expect(names()).toEqual(['Login', 'Travel', 'HotelSearch']);
  });
  it('wants both names of every guest', async () => {
    await toGuests('2');
    await chip('Mr');
    await type('First name 1', 'Rahul');
    await type('Last name 1', '');
    await type('Email', 'a@b.in');
    await press('Continue');
    expect(text()).toContain(messages.passengerName);
    expect(text()).toContain(messages.passengerTitle);
    expect(bodies(BOOK)).toEqual([]);
  });
  it('leads back to the search form when the search has expired', async () => {
    server.answers[`POST ${BOOK}`] = () => [410, {}, 'gone'];
    await toGuests();
    await chip('Mr');
    await type('First name', 'Rahul');
    await type('Last name', 'Sharma');
    await type('Email', 'a@b.in');
    await press('Continue');
    expect(text()).toContain(messages.searchOver);
  });
});
