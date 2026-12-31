/** AutoPay: what is offered, what is sent, and what the user sees when it does not work. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {authActions} from '../features/auth/slice';
import {loadHome} from '../features/home/thunks';
import {toMandate} from '../features/sync/mappers';
import {syncFromServer} from '../features/sync/thunks';
import type {ServerMandate} from '../features/sync/types';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {env} from '../services/env';
import {messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const flush = async (ms = 50) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const textOf = (tree: Tree) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const can = (tree: Tree, label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function' && !n.props.disabled);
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
const go = async (name: string, params?: object) => {await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);}); await flush(500);};

const bill: ServerMandate = {
  id: 'UM7', purpose: 'Electricity', method: 'wallet', biller: 'uppcl', biller_name: 'UPPCL', ref: '2104567890', amount: 2500, max_amount: 4000,
  status: 'ACTIVE', on: true, next_debit: '2027-01-01T18:30:00.000Z', history: [],
};
const terms = {purpose: 'Electricity', amount: 2500, biller: {code: 'uppcl', name: 'UPPCL'}, ref: '2104567890'};
const INTENT = 'POST /v1/upi/mandates/intent';
const APPROVE = 'POST /v1/upi/mandates/UM7/approve';
const LIST = 'GET /v1/upi/mandates';

let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: Tree;
const sent = (path: string) => server.seen.filter(c => c.method === 'POST' && c.path === path).map(c => c.body);
const intents = () => sent('/v1/upi/mandates/intent');
const approvals = () => sent('/v1/upi/mandates/UM7/approve');

beforeEach(async () => {
  jest.useFakeTimers();
  env.testServer = false;
  server = createBackend();
  server.answers['GET /v1/bbps/billers'] = () => [200, {categories: ['Electricity', 'Mobile', 'DTH'], billers: [
    {code: 'uppcl', name: 'UPPCL', category: 'Electricity', pay_by: 'bill'}, {code: 'post', name: 'Postpaid Co', category: 'Mobile', pay_by: 'bill'}, {code: 'dish', name: 'Dish Co', category: 'DTH', pay_by: 'recharge'}]}];
  server.answers['GET /v1/catalog/auto-items'] = () => [200, {items: [{name: 'House rent', group: 'Home', amount: 5000}]}];
  server.answers['GET /v1/bbps/bills'] = () => [200, {bill_id: 'B1', amount: 2480.5, due_in_days: 4, customer: 'Asha', coins: 100}];
  server.answers[INTENT] = b => [201, {id: 'UM7', method: b.method, amount: b.amount, max_amount: b.max_amount}];
  server.answers[APPROVE] = () => [200, bill];
  server.answers[LIST] = () => [200, {items: []}];
  setFetch(server.fetch);
  store = makeStore();
  store.dispatch(authActions.setTokens({accessToken: 'a', refreshToken: 'r'}));
  setTokenProvider(() => store.getState().auth.token);
  await act(async () => {await store.dispatch(loadHome()); await store.dispatch(syncFromServer());});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await flush();
});
afterEach(() => {act(() => tree.unmount()); env.testServer = false; setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

describe('for real users', () => {
  it('offers only billers the server takes, and pays a bill from the wallet', async () => {
    await go('AutoAdd');
    expect(textOf(tree)).toContain('UPPCL');
    ['Postpaid Co', 'Dish Co', 'House rent'].forEach(n => expect(textOf(tree)).not.toContain(n));
    await press(tree, 'UPPCL');
    await type(tree, 'Consumer number', '2104567890');
    await press(tree, 'Fetch bill');
    await press(tree, 'Continue');
    expect(can(tree, 'UPI AutoPay')).toHaveLength(0);
    await type(tree, 'Maximum per debit', '4000');
    expect(intents()).toEqual([]);
    await press(tree, 'Continue');
    await press(tree, 'Approve AutoPay');
    expect(textOf(tree)).toContain(messages.consent);
    expect(approvals()).toEqual([]);
    await press(tree, 'AutoPay consent');
    await press(tree, 'Approve AutoPay');
    expect(intents()).toEqual([{method: 'wallet', biller: 'uppcl', ref: '2104567890', amount: 2481, max_amount: 4000}]);
    expect(approvals()).toEqual([{consent: true}]);
    expect(textOf(tree)).toContain('AutoPay active');
    expect(store.getState().auto.mandates.map(m => m.id)).toEqual(['UM7']);
  });
  it('carries the biller and number over from a bill', async () => {
    await go('BillPay', {category: 'Electricity'});
    await press(tree, 'UPPCL');
    await type(tree, 'Consumer number', '2104567890');
    await press(tree, 'Fetch bill');
    await press(tree, 'Auto-pay this bill every month');
    expect(navigationRef.getCurrentRoute()).toMatchObject({name: 'AutoSetup', params: {amount: 2481, biller: {code: 'uppcl', name: 'UPPCL'}, ref: '2104567890'}});
  });
  it('refuses an amount or a limit out of range before anything is sent', async () => {
    await go('AutoAdd');
    await press(tree, 'UPPCL');
    await type(tree, 'Consumer number', '2104567890');
    await type(tree, 'Usual monthly bill', '199');
    await press(tree, 'Continue');
    expect(textOf(tree)).toContain('Enter an amount from ₹200 to ₹20,000');
    await go('AutoSetup', terms);
    await type(tree, 'Maximum per debit', '2499');
    await press(tree, 'Continue');
    expect(textOf(tree)).toContain('The limit cannot be less than ₹2,500');
    expect(intents()).toEqual([]);
  });
  it('offers nothing without a biller, and no test buttons', async () => {
    await go('AutoSetup', {purpose: 'Rent', amount: 5000});
    expect(can(tree, 'Continue')).toHaveLength(0);
    server.answers[LIST] = () => [200, {items: [bill]}];
    await act(async () => {await store.dispatch(syncFromServer());});
    await go('MandateDetails', {id: 'UM7'});
    expect(can(tree, 'Run test payment')).toHaveLength(0);
  });
  it('asks for KYC first, and offers to add money when the balance is low', async () => {
    await go('AutoSetup', terms); // the balance is 1,250
    expect(can(tree, 'Add money').length).toBeGreaterThan(0);
    await act(async () => {store.dispatch(authActions.applyUser({kyc: 'none'} as never));});
    expect(can(tree, 'Continue')).toHaveLength(0);
    await press(tree, 'Activate with PAN');
    expect(navigationRef.getCurrentRoute()?.name).toBe('Kyc');
  });
});

describe('when approval fails', () => {
  const start = async () => {await go('AutoSetup', terms); await press(tree, 'Continue'); await press(tree, 'AutoPay consent'); await press(tree, 'Approve AutoPay');};
  it('tries the same mandate again', async () => {
    server.answers[APPROVE] = () => [503, {}, 'Not available'];
    await start();
    expect(textOf(tree)).toContain('Not available');
    server.answers[APPROVE] = () => [200, bill];
    await press(tree, 'Approve AutoPay');
    expect([intents().length, approvals().length]).toEqual([1, 2]);
    expect(textOf(tree)).toContain('AutoPay active');
  });
  it('makes a new one when the limit has changed', async () => {
    server.answers[APPROVE] = () => [503, {}, 'Not available'];
    await start();
    await press(tree, 'Change payment method');
    await type(tree, 'Maximum per debit', '3500');
    await press(tree, 'Continue');
    expect(intents().map(b => b.max_amount)).toEqual([3000, 3500]);
  });
  it('makes a new one when the server no longer knows it', async () => {
    server.answers[APPROVE] = () => [404, {}, 'Gone'];
    await start();
    expect(can(tree, 'Approve AutoPay')).toHaveLength(0);
    await press(tree, 'Start again');
    await press(tree, 'Continue');
    expect(intents()).toHaveLength(2);
  });
  it('finds a mandate whose approval went through without an answer', async () => {
    server.answers[APPROVE] = () => {server.answers[LIST] = () => [200, {items: [bill]}]; throw new Error('offline');};
    await start();
    expect(textOf(tree)).toContain('AutoPay active');
    expect(store.getState().auto.mandates).toHaveLength(1);
  });
});

describe('a mandate', () => {
  const show = async (m: ServerMandate) => {
    server.answers[LIST] = () => [200, {items: [m]}];
    await act(async () => {await store.dispatch(syncFromServer());});
    await go('MandateDetails', {id: m.id});
  };
  it('reads the debit date as a day in India, and keeps the old shape working', () => {
    expect(toMandate(bill)).toMatchObject({n: 'UPPCL', next: '2 Jan 2027', max: 4000, method: 'wallet', ref: '2104567890'});
    expect(toMandate({id: 'x', purpose: 'Rent', amount: 1, on: true, status: 'ACTIVE', next_debit: null, biller_name: '', ref: ''})).toEqual({id: 'x', n: 'Rent', amt: 1, on: true, next: '', history: []});
  });
  it('shows the limit, the Coins, the reason of a failure, and opens the order', async () => {
    await show({...bill, history: [
      {at: '2026-12-28T06:00:00.000Z', amount: 4500, coins: 0, ok: false, reason: 'The bill of ₹4,500 is above your limit of ₹4,000.', order_id: ''},
      {at: '2026-11-28T06:00:00.000Z', amount: 2400, coins: 1200, ok: true, reason: '', order_id: 'TX5'}]});
    ['₹4,000', 'KAMALO Wallet', '1,200 Coins', 'is above your limit'].forEach(x => expect(textOf(tree)).toContain(x));
    expect(can(tree, '₹4,500 · Failed')).toHaveLength(0);
    await press(tree, '₹2,400 · Paid');
    expect(navigationRef.getCurrentRoute()).toMatchObject({name: 'OrderDetails', params: {id: 'TX5'}});
  });
  it('runs test payments on a test server: paid, tried again later, and never while paused', async () => {
    env.testServer = true;
    await show(bill);
    server.answers['POST /v1/upi/mandates/UM7/test-run'] = () => [200, {}];
    await press(tree, 'Run test payment');
    expect(store.getState().notifications.toast).toContain('Not paid yet');
    const paid = {...bill, history: [{at: '2026-12-31T06:00:00.000Z', amount: 2400, coins: 1200, ok: true, order_id: 'TX5'}]};
    server.answers['POST /v1/upi/mandates/UM7/test-run'] = () => {server.answers[LIST] = () => [200, {items: [paid]}]; return [200, paid];};
    const reads = server.seen.filter(c => c.path === '/v1/wallet').length;
    await press(tree, 'Run test payment');
    expect(store.getState().notifications.toast).toBe('₹2,400 paid');
    expect(server.seen.filter(c => c.path === '/v1/wallet').length).toBeGreaterThan(reads);
    server.answers['PUT /v1/upi/mandates/UM7'] = () => [200, {...paid, on: false}];
    await press(tree, 'Pause');
    expect(can(tree, 'Run test payment')).toHaveLength(0);
  });
});

it('sends UPI without consent, for something that is not a bill, on a test server', async () => {
  env.testServer = true;
  await go('AutoAdd');
  await press(tree, 'ADD');
  await press(tree, 'ACTIVATE AUTO KAMALO');
  await press(tree, 'Continue');
  await press(tree, 'Approve AutoPay');
  expect(intents()).toEqual([{method: 'upi', purpose: 'House rent', amount: 5000, max_amount: 6000}]);
  expect(approvals()).toEqual([{}]);
});

it('does not offer to try again when a bill is already paid', async () => {
  server.answers['POST /v1/payments/quote'] = () => [409, {}, 'This bill is already paid'];
  await go('Payment', {request: {kind: 'bill', title: 'Bill', brand: null, amount: 100, coins: 0, server: {purpose: 'bill', bill_id: 'B1'}}});
  expect(textOf(tree)).toContain('This bill is already paid');
  expect(can(tree, 'Try again')).toHaveLength(0);
  expect(can(tree, 'Close').length).toBeGreaterThan(0);
});

describe('choosing how to pay on a test server', () => {
  beforeEach(() => {env.testServer = true;});
  it('approves a bill by UPI without KYC, a balance or consent', async () => {
    await act(async () => {store.dispatch(authActions.applyUser({kyc: 'none'} as never));});
    await go('AutoSetup', terms);
    expect(can(tree, 'Continue')).toHaveLength(0); // the wallet comes first, and needs KYC
    await press(tree, 'UPI AutoPay');
    await press(tree, 'Continue');
    expect(intents()).toEqual([{method: 'upi', biller: 'uppcl', ref: '2104567890', amount: 2500, max_amount: 3000}]);
    expect(can(tree, 'AutoPay consent')).toHaveLength(0);
    await press(tree, 'Approve AutoPay');
    expect(approvals()).toEqual([{}]);
    expect(textOf(tree)).toContain('AutoPay active');
  });
  it('makes a new mandate when the method is changed', async () => {
    await go('AutoSetup', terms);
    await press(tree, 'Continue');
    await press(tree, 'Change payment method');
    await press(tree, 'UPI AutoPay');
    await press(tree, 'Continue');
    expect(intents().map(b => b.method)).toEqual(['wallet', 'upi']);
    expect(can(tree, 'AutoPay consent')).toHaveLength(0);
  });
  it("follows the server's method and limit, not the picked ones", async () => {
    server.answers[INTENT] = () => [201, {id: 'UM7', method: 'wallet', amount: 2500, max_amount: 2800}];
    await go('AutoSetup', terms);
    await press(tree, 'UPI AutoPay');
    await press(tree, 'Continue');
    expect(can(tree, 'AutoPay consent').length).toBeGreaterThan(0);
    expect(textOf(tree)).toContain('₹2,800');
  });
  it('does not go back to the setup step once AutoPay is active', async () => {
    await go('AutoSetup', terms);
    await press(tree, 'UPI AutoPay');
    await press(tree, 'Continue');
    await press(tree, 'Approve AutoPay');
    expect(textOf(tree)).toContain('AutoPay active');
    await act(async () => {navigationRef.goBack();});
    await flush(500);
    expect(navigationRef.getRootState()!.routes.map(r => r.name)).toEqual(['Tabs']);
  });
});
