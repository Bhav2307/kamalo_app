/** The user does not wait for the data behind the screens: not on opening the app, not on login, and not after sending money or Coins. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {createBackend} from '../../jest/backend';
import {App} from '../app/App';
import {makeStore, store} from '../app/store';
import {redeem, transferCoins} from '../features/rewards/thunks';
import {fetchHome} from '../features/home/api';
import {syncFromServer} from '../features/sync/thunks';
import {sendMoney} from '../features/wallet/thunks';
import {navigationRef} from '../navigation/ref';
import {setFetch, setTokenProvider} from '../services/apiClient';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../services/push', () => ({startPush: async () => () => {}, flushPendingLink: () => {}, unregisterDevice: async () => {}}));

let server: ReturnType<typeof createBackend>;
let stuck = false;
const route = () => (navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined);
const wait = async (ms: number) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};

beforeEach(() => {
  jest.useFakeTimers();
  stuck = false;
  server = createBackend();
  Object.assign(server.answers, {'POST /v1/wallet/send': () => [200, {}], 'POST /v1/coins/transfers': () => [200, {}]});
  // While `stuck`, everything that is only read never answers.
  setFetch((url, init) => (stuck && (init?.method ?? 'GET') === 'GET' ? new Promise(() => {}) : server.fetch(url, init)));
});
afterEach(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

const signedIn = async () => {
  const s = makeStore();
  s.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await s.dispatch(syncFromServer());
  stuck = true;
  return s;
};

describe('after a payment', () => {
  it('sending money, sending Coins and redeeming finish without the sync, which still runs', async () => {
    const s = await signedIn();
    const before = server.seen.length;
    expect(sendMoney.fulfilled.match(await s.dispatch(sendMoney({to: '9000000001', amount: 10, requestId: 'r'})))).toBe(true);
    expect(s.getState().wallet.bal).toBe(1250);
    expect(transferCoins.fulfilled.match(await s.dispatch(transferCoins({phone: '9000000001', coins: 1, otpRequestId: 'o', otp: '123456', requestId: 'r'})))).toBe(true);
    expect(server.seen.length).toBe(before + 2);
    stuck = false;
    await s.dispatch(sendMoney({to: '9000000001', amount: 10, requestId: 'r2'}));
    await jest.advanceTimersByTimeAsync(10);
    expect(server.seen.slice(before).some(c => c.path === '/v1/wallet' && c.method === 'GET')).toBe(true);
    // The voucher call looks its brand up first, so only the calls after it are held back.
    const redeemed = server.answers['POST /v1/rewards/redeem'];
    server.answers['POST /v1/rewards/redeem'] = b => {stuck = true; return redeemed(b);};
    const res = await s.dispatch(redeem({brand: 'amz', value: 100}));
    expect(res.payload).toBe('TX1');
    expect(s.getState().orders.items[0].id).toBe('TX1');
  });
});

it('does not ask for the hot offers, which no screen uses', async () => {
  await fetchHome();
  expect(server.seen.map(c => c.path)).not.toContain('/v1/offers/hot');
});

it('opens within half a second, and logs in even when the data is slow', async () => {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {tree = TestRenderer.create(<App />);});
  expect(route()).toBeUndefined();
  await wait(550);
  expect(route()).toBe('Login');
  await act(async () => {store.dispatch({type: 'auth/requestOtp/fulfilled', payload: {phone: '9876543210', requestId: 'RQ1'}}); navigationRef.navigate('Otp');});
  await wait(50);
  stuck = true;
  const box = tree.root.findAll(n => n.props.accessibilityLabel === 'One-time code' && typeof n.props.onChangeText === 'function').pop()!;
  await act(async () => {box.props.onChangeText('123456');});
  await wait(1000);
  expect(route()).toBe('Otp');
  await wait(600);
  expect(route()).toBe('Home');
  await act(async () => {tree.unmount();});
});
