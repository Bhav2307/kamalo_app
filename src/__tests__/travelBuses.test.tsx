/** Buses from the travel home to the payment: cities, seats, ladies' seats, stops and passengers. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {DateTimeField} from '../components/organisms/DateTimePicker';
import {syncFromServer} from '../features/sync/thunks';
import {arrangeBuses, arrivesNextDay, isAge, toDecks} from '../features/travel/buses';
import {SEARCH_MS} from '../features/travel/flights';
import type {Bus, Seat} from '../features/travel/types';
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
const SEARCH = '/v1/travel/buses/search';
const SEATS = '/v1/travel/buses/seats';
const BOOK = '/v1/travel/buses/book';
const bus = (o: object = {}) => ({id: 'B1', operator: 'UAT Travels', busType: 'AC Sleeper (2+1)', departure: '21:30', arrival: '05:45', durationMin: 495, fareMin: 900, fareMax: 1200, seatsAvailable: 8, ac: true, sleeper: true, amenities: ['WiFi'], ...o});
const seat = (no: string, row: number, col: number, o: object = {}) => ({no, row, col, deck: 'lower', fare: 900, available: true, ladies: false, sleeper: false, ...o});
const seats = [seat('A1', 0, 0), seat('A2', 0, 1, {ladies: true}), seat('A3', 0, 3, {available: false}), ...[1, 2, 3, 4, 5].map(r => seat(`B${r}`, r, 0))];
const day = () => {const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 20);};

const pickCity = async (field: string, q: string, name: string) => {
  await press(field);
  await type2(q);
  await flush(500);
  await press(name);
};
/** The search bar has no label. */
const type2 = async (value: string) => {
  const hits = tree.root.findAll(n => n.props.placeholder === 'Search for a city' && typeof n.props.onChangeText === 'function');
  await act(async () => {hits[hits.length - 1].props.onChangeText(value);});
};
/** From the travel home to the list of buses. */
const search = async () => {
  await act(async () => {navigationRef.navigate('Travel');});
  await flush(500);
  await press('Buses');
  await pickCity('Leaving from', 'del', 'Delhi');
  await pickCity('Going to', 'jai', 'Jaipur');
  await act(async () => {tree.root.findByType(DateTimeField).props.onChange(day());});
  await press('Search buses');
};
const openSeats = async () => {await search(); await press('UAT Travels 21:30');};
const stops = async () => {await press('Central Bus Stand'); await press('City Center');};

beforeEach(async () => {
  jest.useFakeTimers();
  server = createBackend();
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(syncFromServer());
  // The query is cut off by the test server, so one answer has every city.
  server.answers['GET /v1/travel/buses/cities'] = () => [200, [{id: 122, name: 'Delhi'}, {id: '56', name: 'Jaipur'}]];
  server.answers[`POST ${SEARCH}`] = () => [200, {search_id: 'TS1', items: [bus(), bus({id: 'B2', operator: 'Full Bus', seatsAvailable: 0}), bus({id: 'B3', operator: 'Day Bus', departure: '09:00', arrival: '14:00', ac: false, sleeper: false, fareMin: 400})]}];
  server.answers[`POST ${SEATS}`] = () => [200, {seats, boardingPoints: [{id: 'BP1', name: 'Central Bus Stand', time: '21:30'}, {id: 'BP2', name: 'Ring Road', time: '21:50'}], droppingPoints: [{id: 'DP1', name: 'City Center', time: '05:45'}, {id: 'DP2', name: 'Bypass', time: '05:20'}]}];
  server.answers[`POST ${BOOK}`] = () => [201, {travel_id: 'TR3', type: 'bus', status: 'draft', title: 'Delhi to Jaipur', amount: 1850, coins_to_earn: 185, trip: {}}];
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
  const s = (no: string, row: number, col: number, deck = 'lower') => ({no, row, col, deck}) as Seat;
  const shape = (list: Seat[]) => toDecks(list).map(d => d.rows?.map(r => r.map(x => x?.no ?? '-').join(' ')) ?? null);
  it('draws the seats as they stand, with the long side down', () => {
    const grid = [s('A', 1, 1), s('B', 1, 3), s('C', 2, 1), s('D', 4, 3)];
    expect(shape(grid)).toEqual([['A - B', 'C - -', '- - -', '- - D']]);
    expect(shape(grid.map(x => ({...x, row: x.col, col: x.row})))).toEqual(shape(grid));
    expect(toDecks([s('L', 0, 0), s('U', 0, 0, 'upper')]).map(d => d.name)).toEqual(['Lower deck', 'Upper deck']);
  });
  it('lists the seats when two claim the same place, so that none is hidden', () => {
    const [deck] = toDecks([s('A', 0, 0), s('B', 0, 0)]);
    expect([deck.rows, deck.seats.map(x => x.no)]).toEqual([null, ['A', 'B']]);
  });
  it('sorts, filters, and knows the next day', () => {
    const list = [bus(), bus({id: 'B3', departure: '09:00', durationMin: 300, ac: false, fareMin: 400})] as Bus[];
    expect(arrangeBuses(list, 'Cheapest', {ac: false, sleeper: false}).map(b => b.id)).toEqual(['B3', 'B1']);
    expect(arrangeBuses(list, 'Earliest', {ac: true, sleeper: false}).map(b => b.id)).toEqual(['B1']);
    expect([arrivesNextDay('21:30', '05:45'), arrivesNextDay('09:00', '14:00'), arrivesNextDay('2027-01-20T21:30:00', '2027-01-21T05:45:00')]).toEqual([true, false, true]);
    expect(['0', '1', '120', '121', ''].map(isAge)).toEqual([false, true, true, false, false]);
  });
});

describe('search', () => {
  it('asks the server for cities once the user stops typing', async () => {
    await act(async () => {navigationRef.navigate('BusCityPick', {field: 'from'});});
    await flush(500);
    await type2('d');
    await flush(500);
    await type2('de');
    await flush(100);
    await type2('del');
    await flush(500);
    expect(bodies('/v1/travel/buses/cities')).toHaveLength(1);
  });
  it('can ask again when the cities do not arrive', async () => {
    const good = server.answers['GET /v1/travel/buses/cities'];
    server.answers['GET /v1/travel/buses/cities'] = () => [503, {}, 'down'];
    await act(async () => {navigationRef.navigate('BusCityPick', {field: 'from'});});
    await flush(500);
    await type2('del');
    await flush(500);
    expect(text()).toContain('Could not load the cities');
    server.answers['GET /v1/travel/buses/cities'] = good;
    await press('Retry');
    expect(can('Delhi').length).toBeGreaterThan(0);
  });
  it('needs both cities and a date', async () => {
    await act(async () => {navigationRef.navigate('BusSearch');});
    await flush(500);
    await press('Search buses');
    expect(text()).toContain(messages.busPlaces);
    expect(text()).toContain(messages.travelDate);
    expect(bodies(SEARCH)).toEqual([]);
  });
  it('sends the ids, and does not open a full bus', async () => {
    await search();
    expect(bodies(SEARCH)).toEqual([{source_id: '122', destination_id: '56', date: isoDate(day())}]);
    expect([can('Full Bus 21:30').length, can('Day Bus 09:00').length > 0]).toEqual([0, true]);
    await chip('AC');
    expect(can('Day Bus 09:00')).toHaveLength(0);
  });
  it('asks for the buses again when the search is too old', async () => {
    await search();
    await flush(SEARCH_MS);
    await press('UAT Travels 21:30');
    expect(bodies(SEARCH)).toHaveLength(2);
    expect(bodies(SEATS)).toEqual([]);
  });
});

describe('seats', () => {
  it('goes on only with a seat and both stops', async () => {
    await openSeats();
    expect(bodies(SEATS)).toEqual([{search_id: 'TS1', trip_id: 'B1'}]);
    expect(can('Seat A3, taken')).toHaveLength(0);
    await press('Continue');
    expect(store.getState().notifications.toast).toBe(messages.busPickSeat);
    await press('Seat A1, ₹900');
    await press('Continue');
    expect(store.getState().notifications.toast).toBe(messages.busPickStops);
    await stops();
    await press('Continue');
    expect(names().pop()).toBe('BusPassengers');
  });
  it('stops at six seats, and lets one be given back', async () => {
    await openSeats();
    for (const no of ['A1', 'B1', 'B2', 'B3', 'B4', 'B5']) {await press(`Seat ${no}, ₹900`);}
    await press('Seat A2, ₹900, ladies only');
    expect(store.getState().notifications.toast).toBe(messages.busMaxSeats);
    expect(text()).toContain('Seats A1, B1, B2, B3, B4, B5');
    await press('Seat A1, ₹900');
    expect(text()).toContain('Seats B1, B2, B3, B4, B5');
  });
  it('gives up a seat that someone else took meanwhile', async () => {
    await openSeats();
    await press('Seat A1, ₹900');
    await press('Seat B1, ₹900');
    await stops();
    await press('Continue');
    server.answers[`POST ${SEATS}`] = () => [200, {seats: seats.map(s => (s.no === 'A1' ? {...s, available: false} : s)), boardingPoints: [{id: 'BP1', name: 'Central Bus Stand'}], droppingPoints: [{id: 'DP1', name: 'City Center'}]}];
    await act(async () => {navigationRef.goBack();});
    await flush(500);
    expect(text()).toContain('Seats B1');
    expect(text()).not.toContain('Seats A1');
  });
  it('leads back to the search form when the search has expired', async () => {
    server.answers[`POST ${SEATS}`] = () => [410, {}, 'gone'];
    await openSeats();
    expect(text()).toContain(messages.searchOver);
    await press('Search again');
    expect(names()).toEqual(['Login', 'Travel', 'BusSearch']);
  });
});

describe('passengers', () => {
  const toForm = async () => {
    await openSeats();
    await press('Seat A1, ₹900');
    await press('Seat A2, ₹900, ladies only');
    await stops();
    await press('Continue');
  };
  const fill = async () => {
    await type('Name 1', ' Ravi  Test ');
    await type('Age 1', '30');
    await chip('Male');
    await type('Name 2', 'Asha Test');
    await type('Age 2', '28');
    await type('Email', 'a@b.in');
  };
  it('books, with a woman on the seat for ladies', async () => {
    await toForm();
    expect(text()).toContain(messages.busLadies);
    await fill();
    await press('Continue');
    expect(bodies(BOOK)).toEqual([{search_id: 'TS1', trip_id: 'B1', boarding_id: 'BP1', dropping_id: 'DP1', email: 'a@b.in', mobile: '9876543210',
      passengers: [{seat: 'A1', name: 'Ravi Test', age: 30, gender: 'Male'}, {seat: 'A2', name: 'Asha Test', age: 28, gender: 'Female'}]}]);
    expect(names().pop()).toBe('TravelReview');
    expect(can('PAY ₹1,850').length).toBeGreaterThan(0);
  });
  it('sends nothing until every passenger is complete', async () => {
    await toForm();
    await fill();
    await type('Age 1', '0');
    await press('Continue');
    expect(text()).toContain(messages.busAge);
    expect(bodies(BOOK)).toEqual([]);
  });
  it('shows why the operator refused, and keeps the form', async () => {
    server.answers[`POST ${BOOK}`] = () => [422, {}, 'Seat A1 is taken'];
    await toForm();
    await fill();
    await press('Continue');
    expect(text()).toContain('Seat A1 is taken');
    expect(names().pop()).toBe('BusPassengers');
  });
});
