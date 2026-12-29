/** Sending Coins: the recipient's code, retries that must not send twice, and the history. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {toLedger} from '../features/sync/mappers';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {coinAmountError, coinRecipientError, messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const QUOTE = 'POST /v1/coins/transfers/quote';
const SEND = 'POST /v1/coins/transfers';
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
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  await act(async () => {await store.dispatch(syncFromServer());});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await act(async () => {navigationRef.navigate('Ledger');});
  await flush();
  await press(tree, 'Send Coins');
};
const fill = async () => {
  await type(tree, "Recipient's mobile number", '9000000002');
  await type(tree, 'Coins to send', '200');
  await press(tree, 'Get code');
};

beforeAll(() => {jest.useFakeTimers();});
beforeEach(() => {
  server = createBackend();
  let n = 0;
  server.answers[QUOTE] = () => [200, {otp_request_id: `OTP${++n}`, otp_sent_to: '90••••0002'}];
  server.answers[SEND] = b => (b.otp === '123456' ? [201, {}] : [400, {}, 'The code is incorrect']);
  setFetch(server.fetch);
});
afterEach(() => {act(() => {tree?.unmount();});});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

describe('sending Coins', () => {
  it('goes from the ledger to a finished transfer', async () => {
    await open();
    await fill();
    expect(server.seen.find(c => c.path.endsWith('/quote'))!.body).toEqual({phone: '9000000002', coins: 200});
    expect(textOf(tree)).toContain('90••••0002');
    await type(tree, 'One-time code', '123456');
    expect(sends()).toHaveLength(0); // filling in the code does not send on its own
    const before = server.seen.filter(c => c.path === '/v1/rewards/lots').length;
    await press(tree, 'Send 200 Coins');
    expect(sends()).toEqual([{phone: '9000000002', coins: 200, otp_request_id: 'OTP1', otp: '123456', request_id: expect.stringMatching(/^CT/)}]);
    expect(server.seen.filter(c => c.path === '/v1/rewards/lots').length).toBe(before + 1);
    expect(textOf(tree)).toContain('200 Coins sent');
  });

  it('stops bad details before a code is sent', async () => {
    await open();
    await type(tree, "Recipient's mobile number", '9876543210');
    await type(tree, 'Coins to send', '99999999');
    await press(tree, 'Get code');
    expect(textOf(tree)).toContain(messages.ownNumber);
    expect(textOf(tree)).toContain(messages.coinBalance);
    expect(server.seen.some(c => c.path.endsWith('/quote'))).toBe(false);
  });

  it("shows the server's reason when it refuses the quote", async () => {
    server.answers[QUOTE] = () => [400, {}, 'Send at least 100 Coins'];
    await open();
    await fill();
    expect(textOf(tree)).toContain('Send at least 100 Coins');
  });

  it('clears a wrong code and lets the user try again', async () => {
    await open();
    await fill();
    await type(tree, 'One-time code', '000000');
    await press(tree, 'Send 200 Coins');
    expect(textOf(tree)).toContain('The code is incorrect');
    await type(tree, 'One-time code', '123456');
    await press(tree, 'Send 200 Coins');
    expect(textOf(tree)).toContain('200 Coins sent');
  });

  it('keeps the same request_id after an unclear answer, also with a new code', async () => {
    server.answers[SEND] = () => [503, {}, 'Down'];
    await open();
    await fill();
    await type(tree, 'One-time code', '123456');
    await press(tree, 'Send 200 Coins');
    expect(textOf(tree)).toContain(messages.transferUnknown);
    expect(find(tree, 'Change details', 'onPress')).toBeUndefined();
    await press(tree, 'Send 200 Coins');
    for (let i = 0; i < 31; i++) {await flush(1000);}
    await press(tree, 'Resend code');
    server.answers[SEND] = () => [200, {}];
    await type(tree, 'One-time code', '123456');
    await press(tree, 'Send 200 Coins');
    expect(sends().map(b => b.otp_request_id)).toEqual(['OTP1', 'OTP1', 'OTP2']);
    expect(new Set(sends().map(b => b.request_id)).size).toBe(1);
    expect(textOf(tree)).toContain('200 Coins sent');
  });

  it('uses a new request_id when the details change', async () => {
    await open();
    await fill();
    await type(tree, 'One-time code', '000000');
    await press(tree, 'Send 200 Coins');
    await press(tree, 'Change details');
    await type(tree, 'Coins to send', '300');
    await press(tree, 'Get code');
    await type(tree, 'One-time code', '123456');
    await press(tree, 'Send 300 Coins');
    expect(new Set(sends().map(b => b.request_id)).size).toBe(2);
  });
});

describe('transfer history and rules', () => {
  it('lists transfers and offers a retry when they cannot be loaded', async () => {
    server.answers['GET /v1/coins/transfers'] = () => [500, {}, 'Down'];
    await open();
    await act(async () => {navigationRef.navigate('CoinTransfers');});
    await flush();
    expect(textOf(tree)).toContain('Could not load your transfers');
    server.answers['GET /v1/coins/transfers'] = () => [200, {items: [{id: 'a', direction: 'out', coins: 200, phone: '90••••0002', at: new Date().toISOString()}, {id: 'b', coins: 150}]}];
    await press(tree, 'Retry');
    expect(textOf(tree)).toContain('Sent · 90••••0002');
    expect(textOf(tree)).toContain('-200');
    expect(textOf(tree)).toContain('Coin transfer | ');
  });
  it('checks the number and the amount', () => {
    expect(coinRecipientError('12345', '9000000001')).toBe(messages.mobile);
    expect(coinRecipientError('9000000001', '+91 9000000001')).toBe(messages.ownNumber);
    expect(coinRecipientError('9000000002', '9000000001')).toBeNull();
    expect([coinAmountError(0, 10), coinAmountError(11, 10), coinAmountError(10, 10)]).toEqual([messages.coins, messages.coinBalance, null]);
  });
  it('shows a negative ledger entry of an unknown kind as used', () => {
    const at = new Date().toISOString();
    expect(toLedger([], [{id: '1', kind: 'transfer', coins: -200, desc: 'x', at}, {id: '2', kind: 'transfer', coins: 200, desc: 'y', at}]).entries.map(e => [e.kind, e.coins])).toEqual([['burn', -200], ['earn', 200]]);
  });
});
