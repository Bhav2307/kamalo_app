/** The address book, and choosing an address while paying for a product. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {loadHome} from '../features/home/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const LIST = '/v1/profile/addresses';
const home = {id: 'AD1', label: 'Home', name: 'Asha Sharma', phone: '9826012345', address: '12 Main Road', city: 'Indore', state: 'Madhya Pradesh', pincode: '452001', is_default: true};
const work = {...home, id: 'AD2', label: 'Work', address: '5 Office Park', is_default: false};
let book: (typeof home)[];
let quote: Record<string, unknown>;
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer | null = null;
const flush = async (ms = 50) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const text = () => tree!.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const buttons = (label: string) => tree!.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function' && typeof n.type !== 'string');
const press = async (label: string) => {
  const hit = buttons(label).pop();
  if (!hit) {throw new Error(`Nothing to press: ${label} in ${text()}`);}
  await act(async () => {hit.props.onPress({});});
  await flush();
};
const field = (label: string) => tree!.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function').pop()!;
const type = async (label: string, value: string) => {await act(async () => {field(label).props.onChangeText(value);}); await flush();};
const go = async (name: string, params?: object) => {await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);}); await flush();};
const sent = (method: string, path: string) => server.seen.filter(c => c.method === method && c.path === path).map(c => c.body);
const intents = () => sent('POST', '/v1/payments/intents');
const route = () => navigationRef.getCurrentRoute()!.name;
const checkout = () => go('Payment', {request: {kind: 'product', title: 'Earbuds', brand: null, amount: 500, coins: 0, server: {purpose: 'product', product: 'earbuds'}}});

beforeEach(async () => {
  jest.useFakeTimers();
  book = [home, work];
  quote = {needs_address: true, saved_address: home};
  server = createBackend();
  server.answers[`GET ${LIST}`] = () => [200, {items: book, max: 10}];
  server.answers['POST /v1/payments/quote'] = () => [200, {amount: 500, total: 500, methods: [{id: 'upi', label: 'UPI'}], ...quote}];
  server.answers['POST /v1/payments/intents'] = () => [201, {intent_id: 'PI1', amount: 500, payable: 500, total: 500}];
  const order = server.order({kind: 'product', amount: 500, coins: 0});
  server.answers['POST /v1/payments/confirm'] = () => [200, {status: 'SUCCESS', order, coins_credited: 0}];
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(loadHome());
  await store.dispatch(syncFromServer());
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await flush();
});
afterEach(() => {act(() => tree!.unmount()); tree = null; setFetch(null); setTokenProvider(() => null); jest.useRealTimers(); jest.restoreAllMocks();});

describe('address book', () => {
  it('makes another address the default, and deletes one after asking', async () => {
    server.answers[`PUT ${LIST}/AD2`] = () => {book = [{...work, is_default: true}, {...home, is_default: false}]; return [200, book[0]];};
    server.answers[`DELETE ${LIST}/AD1`] = () => {book = [work]; return [200, {items: book, max: 10}];};
    await go('Addresses');
    expect(text()).toContain('12 Main Road, Indore, Madhya Pradesh - 452001');
    expect(buttons('Deliver here')).toHaveLength(0);
    await press('Make default');
    expect(sent('PUT', `${LIST}/AD2`)).toEqual([{is_default: true}]);
    await press('Delete');
    expect(sent('DELETE', `${LIST}/AD1`)).toHaveLength(0);
    await press('Yes, delete');
    expect(sent('DELETE', `${LIST}/AD1`)).toHaveLength(1);
    expect(text()).not.toContain('12 Main Road');
  });
  it('offers no new address when the book is full', async () => {
    server.answers[`GET ${LIST}`] = () => [200, {items: book, max: 2}];
    await go('Addresses');
    expect(buttons('Add address')).toHaveLength(0);
    expect(text()).toContain('You can save up to 2 addresses');
  });
  it('sends only what was changed', async () => {
    server.answers[`PUT ${LIST}/AD2`] = b => [200, {...work, ...b}];
    await go('Addresses'); await press('Edit');
    await type('Full address', ' 14  Main Road '); await press('Save address');
    expect(sent('PUT', `${LIST}/AD2`)).toEqual([{address: '14 Main Road'}]);
    expect(route()).toBe('Addresses');
  });
  it('checks the form, and shows the answer of the server at its field', async () => {
    server.answers[`POST ${LIST}`] = () => [422, {field: 'pincode'}, 'We do not deliver here'];
    await go('AddressForm');
    expect(field('Name').props.value).toBe('Test User');
    await press('Save address');
    expect(text()).toContain('Enter your city');
    expect(sent('POST', LIST)).toHaveLength(0);
    for (const [k, v] of [['Full address', '12 Main Road'], ['City', 'Indore'], ['State', 'Goa'], ['PIN code', '452001']]) {await type(k, v);}
    await press('Save address');
    expect(sent('POST', LIST)).toEqual([{label: 'Home', name: 'Test User', phone: '9876543210', address: '12 Main Road', city: 'Indore', state: 'Goa', pincode: '452001'}]);
    expect(text()).toContain('We do not deliver here');
    expect(route()).toBe('AddressForm');
  });
});

describe('checkout', () => {
  it('delivers to the saved address, or to another one', async () => {
    await checkout();
    expect(text()).toContain('Deliver to');
    await press('Change');
    await press('Deliver here');
    expect(route()).toBe('Payment');
    expect(text()).toContain('5 Office Park');
    await press('PAY ₹500'); await flush(500);
    expect(intents()).toMatchObject([{purpose: 'product', product: 'earbuds', address_id: 'AD2'}]);
    expect(text()).toContain('₹500 paid');
  });
  it('fills the form with the address of the last order, and pays only with a saved one', async () => {
    quote.saved_address = {...home, id: undefined};
    server.answers[`POST ${LIST}`] = b => [201, {...b, id: 'AD9', is_default: true}];
    await checkout();
    expect(buttons('PAY ₹500')).toHaveLength(0);
    await press('Add delivery address');
    expect(field('City').props.value).toBe('Indore');
    await press('Save address');
    expect(route()).toBe('Payment');
    await press('PAY ₹500'); await flush(500);
    expect(intents()).toMatchObject([{address_id: 'AD9'}]);
  });
  it('asks for no address when none is needed', async () => {
    quote = {needs_address: false, saved_address: home};
    await checkout();
    expect(text()).not.toContain('Deliver to');
    await press('PAY ₹500'); await flush(500);
    expect(intents()[0]).not.toHaveProperty('address_id');
  });
  it('takes the new default when the chosen address was deleted', async () => {
    server.answers['POST /v1/payments/intents'] = () => [404, {field: 'address_id'}, 'Address not found'];
    await checkout();
    quote.saved_address = work;
    await press('PAY ₹500'); await flush(500);
    expect(store.getState().notifications.toast).toContain('This address was deleted');
    expect(text()).toContain('5 Office Park');
    expect(buttons('PAY ₹500').length).toBeGreaterThan(0);
  });
  it('uses a new request id for a corrected address', async () => {
    // A total the user has not seen stops the payment before any money moves.
    let total = 501;
    server.answers['POST /v1/payments/intents'] = () => [201, {intent_id: 'PI1', amount: 500, payable: 500, platform_fee: total - 500, total}];
    server.answers[`PUT ${LIST}/AD1`] = b => [200, {...home, ...b}];
    book = [home];
    await checkout(); await press('PAY ₹500'); await flush(500);
    await press('Change'); await press('Edit'); await type('Full address', '14 Main Road'); await press('Save address');
    expect(text()).toContain('14 Main Road');
    total = 502;
    await press('PAY ₹501'); await flush(500);
    const [a, b] = intents();
    expect([a.address_id, b.address_id]).toEqual(['AD1', 'AD1']);
    expect(b.request_id).not.toBe(a.request_id);
  });
});
