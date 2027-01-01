/** The one-time fee before full KYC: asked for only while it is due, never before the registration, and never twice. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {ordersActions} from '../features/orders/slice';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back', Front: 'front'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const KYC = 'GET /v1/kyc';
const START = 'POST /v1/kyc/hyperverge/start';
const HOME = 'GET /v1/wallet/prepaid';
const CONFIRM = 'POST /v1/payments/confirm';
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: Tree;
const flush = async (ms = 100) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const textOf = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const find = (label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function').pop();
const press = async (label: string) => {await act(async () => {find(label)!.props.onPress({});}); await flush();};
const calls = (key: string) => server.seen.filter(c => `${c.method} ${c.path}` === key).map(c => c.body);
const fee = (due: boolean) => {server.answers[KYC] = () => [200, {full_kyc_fee: {amount: 250, paid: !due, due}}];};
const registered = (yes: boolean) => {server.answers[HOME] = () => [200, {registered: yes, card: null}];};
const open = async () => {
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  await act(async () => {await store.dispatch(syncFromServer());});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await act(async () => {navigationRef.navigate('Kyc');});
  await flush();
  await press('Upgrade to full KYC');
};

beforeAll(() => {jest.useFakeTimers();});
beforeEach(() => {
  server = createBackend();
  const profile = server.answers['GET /v1/profile'];
  server.answers['GET /v1/profile'] = b => {const [code, data] = profile(b); return [code, {...(data as any), user: {...(data as any).user, kyc: 'min', email: 'a@b.in'}}];};
  server.answers['POST /v1/payments/quote'] = () => [200, {amount: 250, platform_fee: 0, fee_gst: 0, total: 250, coins_to_earn: 0, methods: [{id: 'upi', label: 'UPI'}]}];
  server.answers['POST /v1/payments/intents'] = () => [201, {intent_id: 'PI1', amount: 250, payable: 250, total: 250}];
  setFetch(server.fetch);
  fee(true);
  registered(true);
});
afterEach(() => {act(() => {tree?.unmount();});});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

it.each([
  ['with an order', () => ({status: 'SUCCESS', order: server.order({id: 'TX1', kind: 'full_kyc', title: 'Full KYC fee', brand: null, amount: 250, coins: 0, method: 'UPI'})}), true],
  ['without an order', () => ({status: 'SUCCESS'}), false],
])('takes the fee once and goes on to the check, %s', async (_, answer, receipt) => {
  server.answers[CONFIRM] = () => {fee(false); return [200, answer()];};
  await open();
  expect(textOf()).toContain('One-time fee for full KYC');
  expect(find('Start verification')).toBeUndefined();
  await press('Pay ₹250');
  expect(calls('POST /v1/payments/quote')).toEqual([{purpose: 'full_kyc'}]);
  await press('PAY ₹250');
  expect(calls('POST /v1/payments/intents')).toEqual([{name: 'Test User', purpose: 'full_kyc', method: 'upi', use_coins: false, request_id: expect.any(String)}]);
  expect(textOf()).toContain('Fee paid');
  expect(textOf()).not.toContain('You earned');
  expect(!!find('View receipt')).toBe(receipt);
  expect(store.getState().orders.pending ?? []).toEqual([]);
  await press('Continue KYC');
  expect(find('Start verification')).toBeDefined();
});

it.each([['paid already', () => fee(false)], ['the server has no fee', () => {server.answers[KYC] = () => [200, {level: 'min'}];}]])('asks for nothing when %s', async (_, set) => {
  set();
  await open();
  expect(find('Start verification')).toBeDefined();
});

it('asks for the registration before the fee', async () => {
  registered(false);
  await open();
  expect(textOf()).toContain('Register for the card first');
  expect(find('Pay ₹250')).toBeUndefined();
  registered(true);
  await press('Register for the card');
  await act(async () => {navigationRef.goBack();});
  await flush(1000);
  expect(find('Pay ₹250')).toBeDefined();
});

it('takes no money while the server cannot say whether the fee is due', async () => {
  server.answers[KYC] = () => [503, {}, 'Try later'];
  await open();
  expect(textOf()).toContain('Try later');
  expect(find('Pay ₹250')).toBeUndefined();
  expect(find('Upgrade to full KYC')).toBeDefined();
});

it('does not open the payment when the fee was paid in the meantime', async () => {
  await open();
  fee(false);
  await press('Pay ₹250');
  expect(calls('POST /v1/payments/quote')).toHaveLength(0);
  expect(find('Start verification')).toBeDefined();
});

it('opens the fee step when the check is refused for lack of it', async () => {
  fee(false);
  server.answers[START] = () => {fee(true); return [403, {fee: {amount: 250, due: true}}, 'Pay the fee first'];};
  await open();
  await press('Consent');
  await press('Start verification');
  expect(find('Pay ₹250')).toBeDefined();
});

it('shows the reason when the check is refused although nothing is due', async () => {
  fee(false);
  server.answers[START] = () => [403, {fee: {amount: 250}}, 'Pay the fee first'];
  await open();
  await press('Consent');
  await press('Start verification');
  expect(textOf()).toContain('Pay the fee first');
  expect(find('Start verification')).toBeDefined();
});

it('never offers a second payment while the first is being confirmed', async () => {
  await open();
  await act(async () => {store.dispatch(ordersActions.addPending({intentId: 'PI1', razorpay_payment_id: 'p', razorpay_signature: 's', kycFee: true}));});
  expect(textOf()).toContain('We are confirming your payment');
  expect(find('Pay ₹250')).toBeUndefined();
  server.answers[CONFIRM] = () => [503, {}, 'down'];
  await press('Check again');
  expect(find('Pay ₹250')).toBeUndefined();
  server.answers[CONFIRM] = () => {fee(false); return [200, {status: 'SUCCESS'}];};
  await press('Check again');
  expect(calls(CONFIRM).pop()).toEqual({intent_id: 'PI1', razorpay_payment_id: 'p', razorpay_signature: 's'});
  expect(store.getState().orders.pending).toEqual([]);
  expect(find('Start verification')).toBeDefined();
});
