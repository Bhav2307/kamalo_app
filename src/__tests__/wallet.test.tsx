/** The wallet screen, sending money by number, and retries that must not pay twice. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {Icon} from '../components/atoms';
import {syncFromServer} from '../features/sync/thunks';
import {kycGate} from '../navigation/kycGate';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setKycHandler, setTokenProvider} from '../services/apiClient';
import {uuid} from '../utils/format';
import {addMoneyError, messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const SEND = 'POST /v1/wallet/send';
const flush = async (ms = 100) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const textOf = (tree: Tree) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const find = (tree: Tree, label: string, prop: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props[prop] === 'function').pop()!;
const press = async (tree: Tree, label: string) => {await act(async () => {find(tree, label, 'onPress').props.onPress({});}); await flush();};
const type = async (tree: Tree, label: string, v: string) => {await act(async () => {find(tree, label, 'onChangeText').props.onChangeText(v);}); await flush();};

let server: ReturnType<typeof createBackend>;
let tree: Tree;
const sends = () => server.seen.filter(c => `${c.method} ${c.path}` === SEND).map(c => c.body);
const open = async () => {
  const store = makeStore();
  setKycHandler(kycGate(store));
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  await act(async () => {await store.dispatch(syncFromServer());});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await act(async () => {navigationRef.navigate('Wallet');});
  await flush();
  return store;
};
const fill = async (phone = '9000000002', amount = '500') => {
  await type(tree, "Recipient's mobile number", phone);
  await type(tree, 'Amount', amount);
  await press(tree, 'Continue');
};
const confirm = () => press(tree, 'Send ₹500');

beforeAll(() => {jest.useFakeTimers();});
beforeEach(() => {
  server = createBackend();
  server.answers['GET /v1/wallet'] = () => [200, {active: true, kyc: 'full', balance: 1150, limit: 150000, added_this_month: 2000, people: [{id: 'p1', name: 'Asha'}]}];
  server.answers[SEND] = () => [200, {}];
  setFetch(server.fetch);
});
afterEach(() => {act(() => {tree?.unmount();});});
afterAll(() => {setKycHandler(null); setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

describe('wallet home', () => {
  it("shows the server's limit and an icon for each kind of entry", async () => {
    const at = new Date().toISOString();
    server.answers['GET /v1/wallet/passbook'] = () => [200, [{id: '1', kind: 'card_load', title: 'Card load', amount: -100, at}, {id: '2', kind: 'brand_new', title: 'Something', amount: 5, at}]];
    await open();
    expect(textOf(tree)).toContain('Limit ₹1,50,000');
    const icon = (title: string) => tree.root.findAll(n => n.props.title === title && n.props.icon)[0];
    expect([icon('Card load').props.icon, icon('Something').props.icon]).toEqual(['card', 'wallet']);
    expect(icon('Card load').findAllByType(Icon)).toHaveLength(1);
  });

  it('asks for KYC while the wallet is not active, and opens once the server says it is', async () => {
    const active = server.answers['GET /v1/wallet'];
    server.answers['GET /v1/wallet'] = () => [200, {active: false, kyc: 'min', balance: 0}];
    await open();
    expect(textOf(tree)).toContain('Complete KYC');
    expect(textOf(tree)).not.toContain('Passbook');
    server.answers['GET /v1/wallet'] = active;
    await press(tree, 'Complete KYC');
    await act(async () => {navigationRef.goBack();});
    await flush();
    expect(textOf(tree)).toContain('Passbook');
  });
});

describe('sending money', () => {
  it('sends to a typed number', async () => {
    await open();
    await press(tree, 'Send');
    expect(textOf(tree)).not.toContain('Asha');
    await fill();
    expect(sends()).toHaveLength(0);
    expect(textOf(tree)).toContain('+91 9000000002');
    await confirm();
    expect(sends()).toEqual([{to: '9000000002', amount: 500, request_id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)}]);
    expect(textOf(tree)).toContain('₹500 sent to +91 9000000002');
  });

  it('stops a wrong number, the own number and too much money', async () => {
    await open();
    await press(tree, 'Send');
    await fill('123', '5000');
    expect(textOf(tree)).toContain(messages.mobile);
    expect(textOf(tree)).toContain(messages.walletBalance);
    await fill('9876543210', '10');
    expect(textOf(tree)).toContain(messages.ownNumberMoney);
    expect(sends()).toHaveLength(0);
  });

  it('retries an unclear payment with the same request_id and fixed details', async () => {
    server.answers[SEND] = () => [503, {}, 'Down'];
    await open();
    await press(tree, 'Send');
    await fill();
    await confirm();
    expect(textOf(tree)).toContain(messages.sendUnknown);
    expect(find(tree, 'Change details', 'onPress')).toBeUndefined();
    server.answers[SEND] = () => [429, {}, 'Too many tries'];
    await confirm();
    expect(textOf(tree)).toContain('Too many tries');
    expect(find(tree, 'Change details', 'onPress')).toBeUndefined();
    server.answers[SEND] = () => [200, {}];
    await confirm();
    expect(sends()).toHaveLength(3);
    expect(new Set(sends().map(b => b.request_id)).size).toBe(1);
    expect(textOf(tree)).toContain('₹500 sent');
  });

  it("goes back to the details with the server's reason when it refuses, then starts a new payment", async () => {
    server.answers[SEND] = () => [422, {}, 'This number is not on KAMALO'];
    await open();
    await press(tree, 'Send');
    await fill();
    await confirm();
    expect(textOf(tree)).toContain('This number is not on KAMALO');
    server.answers[SEND] = () => [200, {}];
    await fill('9000000003');
    await confirm();
    expect(sends().map(b => b.to)).toEqual(['9000000002', '9000000003']);
    expect(new Set(sends().map(b => b.request_id)).size).toBe(2);
  });
});

describe('a refusal for lack of KYC', () => {
  const refuse = async (key: string) => {server.answers[key] = () => [403, {}, 'Complete full KYC to send money'];};
  it('replaces the sheet with KYC and says why', async () => {
    const store = await open();
    await press(tree, 'Send');
    await act(async () => {store.dispatch({type: 'auth/applyUser', payload: {...store.getState().auth, kyc: 'min'}});});
    await refuse(SEND);
    await fill();
    await confirm();
    expect(navigationRef.getCurrentRoute()?.name).toBe('Kyc');
    expect(store.getState().notifications.toast).toBe('Complete full KYC to send money');
    await act(async () => {navigationRef.goBack();});
    expect(navigationRef.getCurrentRoute()?.name).toBe('Wallet');
  });
  it('stays on the sheet with the reason when KYC is already full', async () => {
    await open();
    await press(tree, 'Send');
    await refuse(SEND);
    await fill();
    await confirm();
    expect(navigationRef.getCurrentRoute()?.name).toBe('SendMoney');
    expect(textOf(tree)).toContain('Complete full KYC to send money');
  });
  it('does not move the user for something that loads by itself', async () => {
    const store = await open();
    await act(async () => {store.dispatch({type: 'auth/applyUser', payload: {...store.getState().auth, kyc: 'min'}});});
    await refuse('GET /v1/wallet/prepaid');
    await refuse('POST /v1/wallet/prepaid/balance');
    await act(async () => {navigationRef.navigate('Card');});
    await flush();
    expect(navigationRef.getCurrentRoute()?.name).toBe('Card');
  });
});

describe('wallet rules', () => {
  it("uses the user's own room for adding money", () => {
    expect(addMoneyError(5, 'full')).toBe(messages.walletMin);
    expect(addMoneyError(500, 'min', {bal: 0, limit: 10000, addedThisMonth: 9800})).toBe('You can add ₹200 more this month');
    expect(addMoneyError(200, 'min', {bal: 0, limit: 10000, addedThisMonth: 9800})).toBeNull();
    expect(addMoneyError(200, 'full', {bal: 199900, limit: 200000})).toBe('Your wallet can hold up to ₹2,00,000');
    expect(addMoneyError(100, 'full', {bal: 199900, limit: 200000})).toBeNull();
  });
  it('makes different ids', () => {expect(new Set(Array.from({length: 500}, uuid)).size).toBe(500);});
});
