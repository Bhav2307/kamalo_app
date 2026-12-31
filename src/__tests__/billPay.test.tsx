/** Recharges and bills: which form a biller gets, what is sent, and what the operator's answer does. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {statusOf} from '../components/organisms/TransactionList';
import {BILLERS} from '../data/catalog';
import {loadHome} from '../features/home/thunks';
import {loadOrder, pay} from '../features/orders/thunks';
import {refreshAfterPush} from '../features/sync/onPush';
import {syncFromServer} from '../features/sync/thunks';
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
  if (!hits.length) {throw new Error(`Nothing to press: ${label}`);}
  await act(async () => {hits[hits.length - 1].props.onPress({});});
  await flush(500);
};
const type = async (tree: Tree, label: string, value: string) => {
  const hits = tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function');
  await act(async () => {hits[hits.length - 1].props.onChangeText(value);});
};

const billers = [
  {code: 'AIR_FIBER', name: 'Airtel', category: 'Broadband', pay_by: 'bill', available: true},
  {code: 'AIR_PRE', name: 'Airtel', category: 'Mobile', pay_by: 'recharge', available: true},
  {code: 'OLD', name: 'Closed Telecom', category: 'Mobile', pay_by: 'recharge', available: false},
  {code: 'AIR_DTH', name: 'Airtel', category: 'DTH', pay_by: 'recharge', available: true},
  {code: 'GAS', name: 'City Gas', category: 'Gas', pay_by: 'bill', available: false},
];
const request: PayRequest = {kind: 'bill', title: 'Airtel recharge', brand: null, amount: 299, coins: 150, server: {purpose: 'recharge', number: '9876543210', operator: 'AIR_PRE', amount: 299}};
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
const orders: object[] = [];
/** The server says SUCCESS whatever the operator did, because the money was taken. */
const confirmWith = (provider: string, status = 'success') => {
  server.answers['POST /v1/payments/confirm'] = () => {
    const order = server.order({id: 'TX9', kind: 'bill', title: 'Airtel recharge', brand: null, amount: 299, coins: 150, has_code: false, status, provider_status: provider});
    orders.splice(0, orders.length, order);
    return [200, {status: 'SUCCESS', provider_status: provider, order, coins_credited: 150}];
  };
};
const buy = () => store.dispatch(pay({request, method: 'UPI', useCoins: false}));
const tx = () => store.getState().orders.items.find(o => o.id === 'TX9')!;
const paths = () => server.seen.map(c => c.path);
const mount = async () => {
  let tree!: Tree;
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await flush();
  return tree;
};
const open = async (category: string) => {await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)('BillPay', {category});}); await flush();};
const quoted = () => server.seen.filter(c => c.path === '/v1/payments/quote').pop()?.body;

beforeEach(async () => {
  jest.useFakeTimers();
  server = createBackend();
  orders.length = 0;
  server.answers['GET /v1/bbps/billers'] = () => [200, {categories: ['Broadband', 'Mobile', 'DTH', 'Gas'], billers}];
  server.answers['GET /v1/orders/transactions'] = () => [200, {items: orders}];
  server.answers['GET /v1/orders/TX9'] = () => [200, orders[0]];
  server.answers['POST /v1/payments/quote'] = () => [200, {amount: 299, platform_fee: 0, fee_gst: 0, total: 299, coins_to_earn: 150, methods: [{id: 'upi', label: 'UPI'}]}];
  setTokenProvider(() => 'a');
  setFetch(server.fetch);
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(loadHome());
  await store.dispatch(syncFromServer());
  server.seen.length = 0;
});
afterEach(() => {jest.useRealTimers(); setFetch(null); setTokenProvider(() => null);});

describe('billers', () => {
  it('hides what cannot be paid, and keeps the same name apart by its code', () => {
    expect(BILLERS).toEqual({
      Broadband: [{code: 'AIR_FIBER', name: 'Airtel', payBy: 'bill'}], Mobile: [{code: 'AIR_PRE', name: 'Airtel', payBy: 'recharge'}], DTH: [{code: 'AIR_DTH', name: 'Airtel', payBy: 'recharge'}],
    });
  });
  it('treats DTH as a recharge with a subscriber ID and an amount', async () => {
    const tree = await mount();
    await open('DTH');
    await press(tree, 'Airtel');
    expect(can(tree, 'Fetch bill')).toHaveLength(0);
    await type(tree, 'Subscriber ID', '1234567');
    await type(tree, 'Amount', '350');
    await press(tree, 'Recharge');
    expect(textOf(tree)).toContain(messages.subscriber);
    expect(quoted()).toBeUndefined();
    await type(tree, 'Subscriber ID', '12345678');
    await press(tree, 'Recharge');
    expect(quoted()).toEqual({purpose: 'recharge', number: '12345678', operator: 'AIR_DTH', amount: 350});
    act(() => {tree.unmount();});
  });
  it('recharges a mobile with a plan or with any amount', async () => {
    const tree = await mount();
    await open('Mobile');
    await press(tree, 'Airtel');
    await type(tree, 'Mobile number', '9876543210');
    await press(tree, 'See plans');
    await press(tree, 'Recharge');
    expect(textOf(tree)).toContain(messages.amount);
    await type(tree, 'Amount', '50');
    await press(tree, 'Recharge');
    expect(quoted()).toEqual({purpose: 'recharge', number: '9876543210', operator: 'AIR_PRE', amount: 50});
    await act(async () => {navigationRef.goBack();});
    await flush(500);
    await press(tree, '₹299 · Popular');
    expect(quoted()).toEqual({purpose: 'recharge', number: '9876543210', operator: 'AIR_PRE', plan: 'PLAN_A'});
    act(() => {tree.unmount();});
  });
});

describe('billers that are not there yet', () => {
  const openBills = async () => {await act(async () => {(navigationRef.navigate as (n: string) => void)('Bills');}); await flush();};
  const failed = 'Billers could not be loaded';
  /** A fresh start of the app: no catalogue, and the billers answer only when `arrive` is called. */
  const start = () => {
    Object.keys(BILLERS).forEach(k => {delete BILLERS[k];});
    store = makeStore();
    store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
    let arrive: () => void = () => {};
    const wait = new Promise<void>(r => {arrive = r;});
    setFetch(async (u, i) => {if (u.includes('/bbps/billers')) {await wait;} return server.fetch(u, i);});
    return arrive;
  };
  it.each([['Bills', openBills, 'DTH'], ['BillPay', () => open('Mobile'), 'Airtel']])('%s waits for them without an error, and shows them when they arrive', async (_, go, expected) => {
    const arrive = start();
    const tree = await mount();
    act(() => {store.dispatch(loadHome());});
    await go();
    expect(textOf(tree)).not.toContain(failed);
    expect(textOf(tree)).not.toContain('No billers are available');
    expect(can(tree, expected)).toHaveLength(0);
    arrive();
    await flush();
    expect(can(tree, expected).length).toBeGreaterThan(0);
    act(() => {tree.unmount();});
  });
  it.each([['Bills', openBills, 'DTH'], ['BillPay', () => open('Mobile'), 'Airtel']])('%s offers Retry when they could not be loaded', async (_, go, expected) => {
    start()();
    const billersAnswer = server.answers['GET /v1/bbps/billers'];
    server.answers['GET /v1/bbps/billers'] = () => [503, {}, 'Down'];
    const tree = await mount();
    await act(async () => {await store.dispatch(loadHome());});
    await go();
    expect(textOf(tree)).toContain(failed);
    server.answers['GET /v1/bbps/billers'] = billersAnswer;
    await press(tree, 'Retry');
    expect(textOf(tree)).not.toContain(failed);
    expect(can(tree, expected).length).toBeGreaterThan(0);
    act(() => {tree.unmount();});
  });
  it('keeps the billers it has while the catalogue loads again', async () => {
    const tree = await mount();
    await openBills();
    setFetch(() => new Promise(() => {}));
    act(() => {store.dispatch(loadHome());});
    await flush();
    expect(can(tree, 'DTH').length).toBeGreaterThan(0);
    act(() => {tree.unmount();});
  });
});

describe("the operator's answer", () => {
  it('shows a waiting recharge as confirming, without a way to pay again', async () => {
    confirmWith('pending');
    const tree = await mount();
    await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)('Payment', {request});});
    await flush(500);
    await press(tree, 'PAY ₹299');
    expect(textOf(tree)).toContain('Confirming');
    expect(textOf(tree)).toContain(messages.providerPending);
    expect(textOf(tree)).not.toContain('You earned');
    expect(can(tree, 'Retry')).toHaveLength(0);
    await press(tree, 'View receipt');
    expect(statusOf(tx())[0]).toBe('Confirming');
    expect(can(tree, 'Check again').length).toBeGreaterThan(0);
    act(() => {tree.unmount();});
  });
  it('shows a refused recharge as failed and refunded, although the server says SUCCESS', async () => {
    confirmWith('failed', 'refunded');
    const tree = await mount();
    await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)('Payment', {request});});
    await flush(500);
    await press(tree, 'PAY ₹299');
    expect(textOf(tree)).toContain('Payment failed');
    expect(textOf(tree)).toContain(messages.providerFailed);
    expect(can(tree, 'Track refund').length).toBeGreaterThan(0);
    expect(statusOf(tx())[0]).toBe('Refunded');
    act(() => {tree.unmount();});
  });
  it('gives no Coins for a refused recharge, and the usual result for a good one', async () => {
    confirmWith('failed', 'refunded');
    expect((await buy()).payload).toMatchObject({ok: false, coins: 0, provider: 'failed'});
    confirmWith('success');
    expect((await buy()).payload).toMatchObject({ok: true, coins: 150, provider: 'success'});
    expect(statusOf(tx())[0]).toBe('Success');
  });
  it('loads the balance again when an opened order turns out to have failed', async () => {
    confirmWith('pending');
    await buy();
    await jest.advanceTimersByTimeAsync(50);
    server.seen.length = 0;
    await store.dispatch(loadOrder('TX9'));
    await jest.advanceTimersByTimeAsync(50);
    expect(paths()).toEqual(['/v1/orders/TX9']); // still waiting: nothing else to load
    Object.assign(orders[0], {status: 'refunded', provider_status: 'failed'});
    await store.dispatch(loadOrder('TX9'));
    await jest.advanceTimersByTimeAsync(50);
    expect(paths()).toContain('/v1/wallet');
    expect(statusOf(tx())[0]).toBe('Refunded');
  });
  it('follows a push about a waiting recharge even right after the payment', async () => {
    confirmWith('pending');
    await buy();
    await jest.advanceTimersByTimeAsync(50);
    server.seen.length = 0;
    Object.assign(orders[0], {status: 'refunded', provider_status: 'failed'});
    store.dispatch(refreshAfterPush({screen: 'OrderDetails'}));
    await jest.advanceTimersByTimeAsync(50);
    expect(paths()).toContain('/v1/wallet');
    expect(statusOf(tx())[0]).toBe('Refunded');
  });
});
