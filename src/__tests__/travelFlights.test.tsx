/** Flights from the travel home to the payment: what is asked, what is sent, and where an old search leads. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {DateTimeField} from '../components/organisms/DateTimePicker';
import {AIRPORTS, findAirports} from '../data/airports';
import {syncFromServer} from '../features/sync/thunks';
import {arrange, SEARCH_MS} from '../features/travel/flights';
import type {Flight} from '../features/travel/types';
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
const SEARCH = '/v1/travel/flights/search';
const BOOK = '/v1/travel/flights/book';
const flight = (o: object = {}) => ({result_id: 'F1', airline: 'IndiGo', flightNo: '6E 2145', depTime: '2027-01-20T06:10:00', arrTime: '2027-01-20T08:25:00', durationMin: 135, stops: 0, price: 4599, refundable: false, seatsLeft: 9, ...o});
const items = [flight(), flight({result_id: 'F2', flightNo: '6E 99', price: 3999, stops: 1, durationMin: 300, seatsLeft: 1}), flight({result_id: 'F3', flightNo: 'AI 7', depTime: '2027-01-20T23:30:00', arrTime: '2027-01-21T01:40:00', durationMin: 130, price: 6000})];
const day = () => {const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 20);};

/** From the travel home to the list of flights. */
const search = async (adults = '1') => {
  await act(async () => {navigationRef.navigate('Travel');});
  await flush(500);
  await press('Flights');
  await press('Flying from');
  await press('Delhi (DEL)');
  await press('Flying to');
  await press('Mumbai (BOM)');
  await act(async () => {tree.root.findByType(DateTimeField).props.onChange(day());});
  await chip(adults);
  await press('Search flights');
};
const fill = async () => {
  await chip('Mr');
  await type('First name', ' Rahul ');
  await type('Last name', 'Sharma');
  await type('Email', 'a@b.in');
};

beforeEach(async () => {
  jest.useFakeTimers();
  server = createBackend();
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(syncFromServer());
  server.answers[`POST ${SEARCH}`] = () => [200, {search_id: 'TS1', items}];
  server.answers[`POST ${BOOK}`] = () => [201, {travel_id: 'TR1', type: 'flight', status: 'draft', title: 'DEL to BOM', amount: 4650, coins_to_earn: 465, trip: {}}];
  await act(async () => {
    tree = TestRenderer.create(
      <Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Login" /></NavigationContainer></SafeAreaProvider></Provider>,
    );
  });
  await flush();
});
afterEach(() => {act(() => {tree.unmount();}); jest.useRealTimers();});
afterAll(() => {setFetch(null); setTokenProvider(() => null);});

describe('airports', () => {
  it('has each code once, and every part of each line', () => {
    expect(new Set(AIRPORTS.map(a => a.code)).size).toBe(AIRPORTS.length);
    expect(AIRPORTS.filter(a => !/^[A-Z]{3}$/.test(a.code) || !a.city || !a.name || a.also === undefined)).toEqual([]);
  });
  it('finds a city by its code, its name and its old name', () => {
    expect(['bom', 'Bomb', 'mumb'].map(q => findAirports(q)[0].code)).toEqual(['BOM', 'BOM', 'BOM']);
    expect(findAirports('mumbai').map(x => x.code)).toEqual(['BOM', 'NMI']);
    expect(findAirports('delhi')[0].code).toBe('DEL');
    expect(findAirports('goa').map(a => a.code)).toEqual(['GOI', 'GOX']);
    expect(findAirports('zzz')).toEqual([]);
  });
});

describe('search', () => {
  it('asks for both places and a date first', async () => {
    await act(async () => {navigationRef.navigate('FlightSearch', {origin: 'DEL', destination: 'DEL'});});
    await flush(500);
    await press('Search flights');
    expect(text()).toContain(messages.flightSamePlace);
    expect(text()).toContain(messages.travelDate);
    expect(bodies(SEARCH)).toEqual([]);
  });
  it('sends what was chosen, for adults only', async () => {
    await search('2');
    expect(bodies(SEARCH)).toEqual([{origin: 'DEL', destination: 'BOM', depart_date: isoDate(day()), adults: 2, children: 0, infants: 0, cabin_class: 'Economy'}]);
    // One seat is left on this flight, and there are two adults.
    expect(text()).toContain('Not enough seats');
    expect([can('IndiGo 6E 99').length, can('IndiGo 6E 2145').length > 0]).toEqual([0, true]);
  });
  it('sends the class spelled as the server wants it', async () => {
    await act(async () => {navigationRef.navigate('FlightSearch', {origin: 'DEL', destination: 'BOM'});});
    await flush(500);
    await act(async () => {tree.root.findByType(DateTimeField).props.onChange(day());});
    await chip('Premium Economy');
    await press('Search flights');
    expect(bodies(SEARCH)[0].cabin_class).toBe('PremiumEconomy');
    expect(text()).toContain('Premium Economy');
  });
  it('sorts and filters', () => {
    const list = items.map(i => ({...i, id: i.result_id})) as unknown as Flight[];
    const ids = (...a: [Parameters<typeof arrange>[1], boolean]) => arrange(list, ...a).map(f => f.id);
    expect([ids('Cheapest', false), ids('Fastest', false), ids('Cheapest', true)]).toEqual([['F2', 'F1', 'F3'], ['F3', 'F1', 'F2'], ['F1', 'F3']]);
  });
  it('says so when there are none, and can try again after an error', async () => {
    server.answers[`POST ${SEARCH}`] = () => [502, {}, 'The airlines did not answer'];
    await search();
    expect(text()).toContain('The airlines did not answer');
    server.answers[`POST ${SEARCH}`] = () => [200, {search_id: 'TS2', items: []}];
    await press('Retry');
    expect(text()).toContain('No flights on this day.');
  });
  it('shows the words of the server when travel is switched off', async () => {
    server.answers[`POST ${SEARCH}`] = () => [503, {}, 'Travel is not available right now'];
    await search();
    expect(text()).toContain('Travel is not available right now');
  });
  it('asks for the fares again when the search is too old', async () => {
    await search();
    await flush(SEARCH_MS);
    await press('IndiGo 6E 2145');
    expect(bodies(SEARCH)).toHaveLength(2);
    expect(names()).not.toContain('FlightPassengers');
  });
});

describe('passengers', () => {
  it('books, and shows the fixed amount and not the one of the search', async () => {
    await search();
    await press('IndiGo 6E 2145');
    await fill();
    await press('Continue');
    expect(bodies(BOOK)).toEqual([{search_id: 'TS1', result_id: 'F1', email: 'a@b.in', mobile: '9876543210', passengers: [{title: 'Mr', first_name: 'Rahul', last_name: 'Sharma', pax_type: 1, gender: 1}]}]);
    expect(names().pop()).toBe('TravelReview');
    expect(can('PAY ₹4,650').length).toBeGreaterThan(0);
  });
  it('sends nothing until every passenger is complete', async () => {
    await search('2');
    await press('IndiGo 6E 2145');
    await chip('Mr');
    await type('Email', 'a@b.in');
    await press('Continue');
    expect(text()).toContain(messages.checkPassengers);
    await chip('Mrs', 1);
    await type('First name 2', 'राधा');
    await type('Last name 2', 'Rao');
    await press('Continue');
    expect(text()).toContain(messages.passengerName);
    expect(bodies(BOOK)).toEqual([]);
    await type('First name 2', 'Radha');
    await press('Continue');
    expect(bodies(BOOK)[0].passengers.map((p: {gender: number}) => p.gender)).toEqual([1, 2]);
  });
  it('keeps the form when the airline refuses, with the reason', async () => {
    server.answers[`POST ${BOOK}`] = () => [422, {}, 'The name is too short'];
    await search();
    await press('IndiGo 6E 2145');
    await fill();
    await press('Continue');
    expect(text()).toContain('The name is too short');
    expect(can('Continue').length).toBeGreaterThan(0);
  });
  it('goes back to the search form when the search has expired', async () => {
    server.answers[`POST ${BOOK}`] = () => [410, {}, 'gone'];
    await search();
    await press('IndiGo 6E 2145');
    await fill();
    await press('Continue');
    expect(text()).toContain(messages.searchOver);
    await press('Search again');
    expect(names()).toEqual(['Login', 'Travel', 'FlightSearch']);
    expect(text()).toContain('Delhi (DEL)');
  });
  it('leaves no form behind a paid trip', async () => {
    server.answers['POST /v1/payments/quote'] = () => [200, {amount: 4650, total: 4650, methods: [{id: 'upi', label: 'UPI'}]}];
    server.answers['POST /v1/payments/confirm'] = () => [200, {status: 'SUCCESS', travel_status: 'confirmed', order: server.order({id: 'TX9', kind: 'travel', brand: null, amount: 4650}), coins_credited: 465}];
    server.answers['GET /v1/travel/bookings/TR1'] = () => [200, {travel_id: 'TR1', type: 'flight', status: 'confirmed', title: 'DEL to BOM', amount: 4650, pnr: 'ABC123'}];
    await search();
    await press('IndiGo 6E 2145');
    await fill();
    await press('Continue');
    await press('PAY ₹4,650');
    await press('PAY ₹4,650');
    await press('View trip');
    expect(names()).toEqual(['Login', 'Travel', 'FlightSearch', 'Trip']);
    expect(text()).toContain('ABC123');
  });
});
