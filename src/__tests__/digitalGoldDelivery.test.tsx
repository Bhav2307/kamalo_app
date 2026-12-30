/** Coins on sale, addresses, the order and its tracking. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {orderTotals} from '../features/digitalGold/math';
import {messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const RATES = 'GET /v1/gold/rates';
const COINS = 'GET /v1/gold/coins';
const ADDRESSES = 'GET /v1/gold/addresses';
const ORDER = 'POST /v1/gold/coins/orders';
const ONE = 'GET /v1/gold/coins/orders/GC1';
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: Tree;
const flush = async (ms = 100) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const text = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const find = (label: string, prop: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props[prop] === 'function').pop();
const press = async (label: string) => {await act(async () => {find(label, 'onPress')!.props.onPress({});}); await flush();};
const type = async (label: string, v: string) => {await act(async () => {find(label, 'onChangeText')!.props.onChangeText(v);}); await flush();};
const calls = (key: string) => server.seen.filter(c => `${c.method} ${c.path}` === key).map(c => c.body);
const route = () => navigationRef.getCurrentRoute()?.name;

const rates = (goldBuy = 7210, ms = 270000) => [200, {
  block_id: 'B1', valid_till: new Date(Date.now() + ms).toISOString(),
  gold: {buy: 7000, buy_with_gst: goldBuy, sell: 6800, buy_gst: 210}, silver: {buy: 90, buy_with_gst: 92.7, sell: 86, buy_gst: 2.7},
}] as [number, object];
const account = (o: object = {}) => {server.answers['GET /v1/gold'] = () => [200, {registered: true, kyc_status: 'approved', gold_grams: 0.0493, silver_grams: 2.1574, ...o}];};
const open = async (kyc = 'min') => {
  const profile = server.answers['GET /v1/profile'];
  server.answers['GET /v1/profile'] = b => {const [s, d] = profile(b) as [number, {user: object}]; return [s, {...d, user: {...d.user, kyc}}];};
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  await act(async () => {await store.dispatch(syncFromServer());});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Login" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await flush();
};
const G = {sku: 'G1', name: 'Gold half', metal: 'gold', grams: 0.5, purity: '99.9', price: 300, image: null};
const S = {sku: 'S1', name: 'Silver ten', metal: 'silver', grams: 10, purity: '99.9', price: 300, image: null};
const HOME1 = {id: 'A1', name: 'Asha Verma', phone: '9000000777', address: '12 MG Road, Pune', pincode: '411038'};
const placed = (o: object = {}) => ({order_id: 'GC1', status: 'PLACED', items: [{...G, quantity: 1}], gold_grams: 0.5, silver_grams: 0, charges: 300, address: HOME1, courier: null, tracking_number: null, at: '2026-12-30T10:00:00Z', balance: 950, ...o});
const go = async (name: 'GoldCoins' | 'GoldAddresses' | 'CoinOrders', kyc?: string) => {await open(kyc); await act(async () => {navigationRef.navigate(name);}); await flush();};
const back = async () => {await act(async () => {navigationRef.goBack();}); await flush();};
const checkout = async () => {await go('GoldCoins'); await press('Add one Gold half'); await press('Continue');};
const offline = () => {throw new Error('offline');};

beforeAll(() => {jest.useFakeTimers();});
beforeEach(() => {server = createBackend(); setFetch(server.fetch); account({gold_grams: 2, silver_grams: 15}); server.answers[COINS] = () => [200, [G, S]]; server.answers[ADDRESSES] = () => [200, [HOME1]]; server.answers[ORDER] = () => [201, placed()]; server.answers[ONE] = () => [200, placed()]; server.answers[RATES] = () => rates();});
afterEach(() => {act(() => {tree?.unmount();});});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

describe('ordering', () => {
  it('adds up without float errors', () => {
    expect(orderTotals([{...G, metal: 'gold', grams: 0.1, price: 0.1, quantity: 3}, {...S, metal: 'silver', quantity: 2}])).toEqual({gold: 0.3, silver: 20, charges: 600.3});
  });
  it('orders gold and silver together after a last look, and empties the choice', async () => {
    await go('GoldCoins');
    await press('Add one Gold half');
    await press('Add one Gold half');
    await act(async () => {tree.root.findAll(n => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function')[1].props.onPress();});
    await press('Add one Silver ten');
    await press('Continue');
    await press('Continue');
    for (const part of ['1 g', '10 g', '₹900', 'Asha Verma', '12 MG Road, Pune - 411038', 'You cannot cancel this order from the app.']) {expect(text()).toContain(part);}
    expect(calls(ORDER)).toHaveLength(0);
    await press('Place order');
    expect(calls(ORDER)).toEqual([{request_id: expect.any(String), address_id: 'A1', items: [{sku: 'G1', quantity: 2}, {sku: 'S1', quantity: 1}]}]);
    expect(route()).toBe('CoinOrder');
    expect(text()).toContain('Order placed');
    expect(store.getState().digitalGold.cart).toBeUndefined();
  });
  it('allows at most ten of a coin', async () => {
    await go('GoldCoins');
    for (let i = 0; i < 10; i++) {await press('Add one Gold half');}
    expect(store.getState().digitalGold.cart).toEqual({G1: 10});
    expect(tree.root.findAll(n => n.props.accessibilityLabel === 'Add one Gold half' && n.props.disabled === true).length).toBeGreaterThan(0);
  });
  it('offers to buy metal or add money when there is too little', async () => {
    account({gold_grams: 0.4, silver_grams: 0});
    server.answers['GET /v1/wallet'] = () => [200, {active: true, balance: 10}];
    await checkout();
    expect(text()).toContain('You have 0.4 g of Digital Gold');
    expect(text()).toContain(messages.walletBalance);
    expect(find('Add money', 'onPress')).toBeDefined();
    await press('Buy Digital Gold');
    expect(route()).toBe('GoldTrade');
  });
  it('needs the PAN', async () => {
    await go('GoldCoins', 'none');
    await press('Add one Gold half');
    await press('Continue');
    expect(text()).toContain('Verify your PAN to order coins.');
    await press('Verify PAN');
    expect(route()).toBe('Kyc');
  });
  it('needs an address, and picks the one that was just added', async () => {
    const list: object[] = [HOME1, {...HOME1, id: 'A2', name: 'Ravi'}];
    server.answers[ADDRESSES] = () => [200, [...list]];
    server.answers['POST /v1/gold/addresses'] = b => {list.push({...b, id: 'A3'}); return [201, {...b, id: 'A3'}];};
    await checkout();
    await press('Continue');
    expect(text()).toContain(messages.pickAddress);
    await press('Add address');
    await type('Name', 'Asha D\'Souza');
    await type('Mobile number', '9000000777');
    await type('Full address', '  7 Hill Road,  Mumbai ');
    await type('PIN code', '400050');
    await press('Save address');
    expect(calls('POST /v1/gold/addresses')).toEqual([{name: 'Asha D\'Souza', phone: '9000000777', address: '7 Hill Road, Mumbai', pincode: '400050'}]);
    await press('Continue');
    await press('Place order');
    expect(calls(ORDER)).toEqual([expect.objectContaining({address_id: 'A3'})]);
  });
  it('asks again when the charges have changed', async () => {
    await checkout();
    server.answers[COINS] = () => [200, [{...G, price: 450}]];
    await press('Continue');
    expect(text()).toContain('The weight or the charges have changed.');
    expect(text()).toContain('₹450');
    expect(find('Place order', 'onPress')).toBeUndefined();
    await press('Continue');
    expect(find('Place order', 'onPress')).toBeDefined();
    await press('Change details');
    server.answers[COINS] = () => [200, [S]];
    await press('Continue');
    expect(text()).toContain('no longer on sale');
  });
  it('hides the button while delivery is not open', async () => {
    server.answers[ORDER] = () => [503, {code: 'DELIVERY_CLOSED'}, 'Coin delivery is not open yet'];
    await checkout();
    await press('Continue');
    await press('Place order');
    expect(text()).toContain('Coin delivery is not open yet');
    expect(store.getState().digitalGold.openOrder).toBeUndefined();
    expect(find('Place order', 'onPress')).toBeUndefined();
    expect(route()).toBe('CoinCheckout');
  });
  it('blocks another order while one is unclear, and repeats the same one', async () => {
    await checkout();
    await press('Continue');
    server.answers[ORDER] = offline;
    await press('Place order');
    expect(route()).toBe('GoldCoins');
    expect(text()).toContain('Confirming your last coin order');
    expect(find('Add one Gold half', 'onPress')).toBeUndefined();
    server.answers[ORDER] = () => [201, placed()];
    await press('Check again');
    const [a, b] = calls(ORDER);
    expect(b).toEqual(a);
    expect(route()).toBe('CoinOrder');
  });
  it('shows a pending order and follows it by its id', async () => {
    server.answers[ORDER] = () => [202, placed({status: 'PENDING'})];
    server.answers[ONE] = () => [200, placed({status: 'PENDING'})];
    await checkout();
    await press('Continue');
    await press('Place order');
    expect(text()).toContain('Please do not order again.');
    server.answers[ONE] = () => [200, placed()];
    await press('Check again');
    expect(text()).toContain('Order placed');
    expect(store.getState().digitalGold.openOrder).toBeUndefined();
    expect(calls(ORDER)).toHaveLength(1);
  });
});

describe('addresses', () => {
  it('checks the form and shows what the server does not accept at its field', async () => {
    server.answers['POST /v1/gold/addresses'] = () => [422, {field: 'pincode'}, 'We do not deliver there'];
    await go('GoldAddresses');
    await press('Add address');
    await type('Name', 'Asha 2');
    await type('Mobile number', '12345');
    await type('Full address', 'short');
    await press('Save address');
    for (const m of [messages.deliveryName, messages.mobile, messages.deliveryAddress, messages.pinCode]) {expect(text()).toContain(m);}
    expect(calls('POST /v1/gold/addresses')).toHaveLength(0);
    await type('Name', 'Asha');
    await type('Mobile number', '9000000777');
    await type('Full address', '12 MG Road, Pune');
    await type('PIN code', '411038');
    await press('Save address');
    expect(route()).toBe('GoldAddressForm');
    expect(text()).toContain('We do not deliver there');
  });
  it('deletes only after a second tap', async () => {
    server.answers['DELETE /v1/gold/addresses/A1'] = () => {server.answers[ADDRESSES] = () => [200, []]; return [200, {}];};
    await go('GoldAddresses');
    await press('Delete');
    expect(calls('DELETE /v1/gold/addresses/A1')).toHaveLength(0);
    await press('Yes, delete');
    expect(text()).toContain('No addresses yet.');
  });
  it('does not offer an eleventh', async () => {
    server.answers[ADDRESSES] = () => [200, Array.from({length: 10}, (_, i) => ({...HOME1, id: `A${i}`}))];
    await go('GoldAddresses');
    expect(find('Add address', 'onPress')).toBeUndefined();
    expect(text()).toContain('You can save up to 10 addresses.');
  });
});

describe('tracking', () => {
  it.each([
    ['DISPATCHED', 'On the way'], ['RTO', 'Please contact support.'], ['CANCELLED', 'The charges are refunded to your wallet.'], ['DELIVERED', 'Delivered'], ['SOMETHING_NEW', 'SOMETHING_NEW'],
  ])('shows %s', async (status, words) => {
    server.answers['GET /v1/gold/coins/orders'] = () => [200, [placed()]];
    server.answers[ONE] = () => [200, placed({status, courier: 'Blue Dart', tracking_number: 'BD1'})];
    await go('CoinOrders');
    await press('Gold half × 1');
    expect(text()).toContain(words);
    expect(text()).toContain('Courier | Blue Dart | Tracking number | BD1');
    expect(!!find('Contact support', 'onPress')).toBe(status === 'RTO');
    expect(!!find('Show invoice', 'onPress')).toBe(status !== 'CANCELLED');
    await back();
    expect(route()).toBe('CoinOrders');
  });
});

describe('drawing the coins', () => {
  const texts = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});
  it('draws only the card whose number was changed', async () => {
    server.answers[COINS] = () => [200, [G, {...G, sku: 'G2', name: 'Gold one', grams: 1}, {...G, sku: 'G3', name: 'Gold two', grams: 2}]];
    account();
    await go('GoldCoins');
    await press('Add one Gold half');
    const before = new Set<object>(texts());
    await press('Add one Gold two');
    const drawn = texts().filter(p => !before.has(p)).map(p => [p.children].flat().join(''));
    expect(drawn).toContain('Gold two');
    expect(drawn).not.toContain('Gold one');
  });
});
