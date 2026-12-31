/** UPI in the Zokudo app: opening it, coming back, and never calling an unclear answer paid. */
import React from 'react';
import {AppState, Linking} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createBackend} from '../../jest/backend';
import {App} from '../app/App';
import {store} from '../app/store';
import {navigationRef} from '../navigation/ref';
import {setFetch} from '../services/apiClient';
import {messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const LAUNCH = 'POST /v1/wallet/prepaid/upi/launch';
const STATUS = 'GET /v1/wallet/prepaid/upi/status';
const LINK = 'zokudo://launch?token=SECRET1';
const BACK = 'kamalo://upi/callback?status=SUCCESS&requestId=r%201';
let server: ReturnType<typeof createBackend>;
let tree: TestRenderer.ReactTestRenderer;
let urls: string[];
let kyc: string;
let onState: ((s: string) => void)[];
let onUrl: ((e: {url: string}) => void)[];
let openURL: jest.SpyInstance;
const flush = async (ms = 100) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const textOf = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const find = (label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function').pop();
const press = async (label: string) => {await act(async () => {find(label)!.props.onPress({});}); await flush();};
const calls = (key: string) => server.seen.filter(c => `${c.method} ${c.path}` === key).map(c => c.body);
const answer = (status: string, id = 'r 1') => {server.answers[STATUS] = () => [200, {items: [{request_id: id, status, at: '2026-12-31T10:51:04.699Z'}]}];};
const asked = () => urls.filter(u => u.includes('upi/status')).map(u => u.split('/upi/status')[1]);
const back = async (url = BACK) => {await act(async () => {onState.forEach(cb => cb('active')); onUrl.forEach(cb => cb({url}));}); await flush();};
const route = () => navigationRef.getCurrentRoute()?.name;
const start = async (loggedIn = true) => {
  if (loggedIn) {store.dispatch({type: 'auth/confirmOtp/fulfilled', payload: {token: 'a', refreshToken: 'r', isNew: false, user: {id: 'u1', phone: '9876543210', name: 'Test User', email: 'a@b.in', onboarded: true, lang: 'en', interests: [], prefs: {}, kyc, panMasked: '', referralCode: '', recentBrands: [], testMode: false}}});}
  await act(async () => {tree = TestRenderer.create(<App />);});
  await flush(1000);
};
const openCard = async () => {await start(); await act(async () => {navigationRef.navigate('Card');}); await flush();};

beforeAll(() => {jest.useFakeTimers();});
beforeEach(async () => {
  // What the last test saved would log this one out.
  await AsyncStorage.clear();
  urls = []; onState = []; onUrl = []; kyc = 'full';
  server = createBackend();
  const profile = server.answers['GET /v1/profile'];
  server.answers['GET /v1/profile'] = b => {const [code, data] = profile(b); return [code, {...(data as any), user: {...(data as any).user, kyc}}];};
  server.answers['GET /v1/wallet/prepaid'] = () => [200, {registered: true, card: {status: 'ACTIVE', last4: '0001'}, physical_card: null}];
  server.answers[LAUNCH] = () => [200, {app_link: LINK, web_link: 'https://zokudo.test/x'}];
  answer('SUCCESS');
  setFetch(async (url, init) => {urls.push(url); return server.fetch(url, init);});
  openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(null);
  jest.spyOn(Linking, 'addEventListener').mockImplementation((_: any, cb: any) => {onUrl.push(cb); return {remove: () => {onUrl = onUrl.filter(x => x !== cb);}} as any;});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, cb: any) => {onState.push(cb); return {remove: () => {onState = onState.filter(x => x !== cb);}} as any;});
});
afterEach(async () => {await act(async () => {tree?.unmount();}); store.dispatch({type: 'auth/logout'}); await flush(1000); jest.restoreAllMocks();});
afterAll(() => {setFetch(null); jest.useRealTimers();});

const payInZokudo = async () => {await openCard(); await press('Pay by UPI'); await press('Open the Zokudo app');};

it('opens the Zokudo app, and asks about the payment in the return link', async () => {
  await payInZokudo();
  expect(calls(LAUNCH)).toEqual([{device_id: expect.any(String)}]);
  expect(openURL).toHaveBeenCalledWith(LINK);
  expect(JSON.stringify([store.getState(), navigationRef.getRootState()])).not.toContain('SECRET1');
  await back();
  expect(asked()).toEqual(['?request_id=r%201']);
  expect(textOf()).toContain('Payment successful');
  expect(find('Check again')).toBeUndefined();
});

it('never asks without an ID, and never calls that paid', async () => {
  await payInZokudo();
  await act(async () => {onState.forEach(cb => cb('active'));});
  await flush();
  await back('kamalo://upi/callback');
  await back('kamalo://upi/callback?requestId=%E0%A4%A');
  expect(asked()).toEqual([]);
  expect(textOf()).toContain('Not confirmed yet');
  expect(textOf()).toContain(messages.upiUnknown);
});

it.each([['FAILED', 'Payment failed'], ['CANCELLED', 'Payment cancelled'], ['REVERSED', 'Not confirmed yet']])('shows %s as "%s"', async (status, text) => {
  answer(status);
  await payInZokudo();
  await back();
  expect(textOf()).toContain(text);
  expect(textOf()).not.toContain('Payment successful');
});

it('does not take the answer about another payment', async () => {
  answer('SUCCESS', 'older');
  await payInZokudo();
  await back();
  expect(textOf()).toContain('Not confirmed yet');
});

it('keeps asking while there is no final answer, then leaves it to the user', async () => {
  server.answers[STATUS] = () => [200, {items: []}];
  await payInZokudo();
  await back();
  expect(textOf()).toContain('Checking your payment');
  answer('PENDING');
  await flush(3000);
  expect(asked()).toHaveLength(2);
  expect(textOf()).toContain('Checking your payment');
  for (let i = 0; i < 12; i++) {await flush(3000);}
  expect(asked()).toHaveLength(10);
  answer('SUCCESS');
  await press('Check again');
  expect(textOf()).toContain('Payment successful');
  await flush(9000);
  expect(asked()).toHaveLength(11);
});

it('does not show the last answer for the next payment', async () => {
  await payInZokudo();
  await back();
  expect(textOf()).toContain('Payment successful');
  await press('Open the Zokudo app');
  await act(async () => {onState.forEach(cb => cb('active'));});
  await flush();
  expect(textOf()).not.toContain('Payment successful');
  expect(textOf()).toContain('Not confirmed yet');
  answer('FAILED', 'r2');
  await back('kamalo://upi/callback?requestId=r2');
  expect(asked()).toEqual(['?request_id=r%201', '?request_id=r2']);
  expect(textOf()).toContain('Payment failed');
});

it('says so when the server cannot be asked', async () => {
  server.answers[STATUS] = () => [503, {}, 'Try later'];
  await payInZokudo();
  await back();
  expect(textOf()).toContain('Not confirmed yet');
  expect(textOf()).toContain('Try later');
  answer('SUCCESS');
  await press('Check again');
  expect(textOf()).toContain('Payment successful');
  expect(textOf()).not.toContain('Try later');
});

it('says so when the Zokudo app is missing, or the server sends no usable link', async () => {
  openURL.mockRejectedValue(new Error('No Activity found to handle Intent zokudo://launch?token=SECRET1'));
  await payInZokudo();
  expect(textOf()).toContain(messages.zokudoApp);
  expect(textOf()).not.toContain('SECRET1');
  expect(textOf()).not.toContain('Not confirmed yet');
  openURL.mockClear();
  for (const reply of [{}, {app_link: 'http://plain.test/x'}, {app_link: 'nonsense'}]) {
    server.answers[LAUNCH] = () => [200, reply];
    await press('Open the Zokudo app');
    expect(textOf()).toContain('UPI is not available right now');
  }
  expect(openURL).not.toHaveBeenCalled();
});

it('opens the UPI screen from the return link only', async () => {
  await start();
  await back('kamalo://upi/callbacks?requestId=x');
  await back('kamalo://other');
  expect(route()).toBe('Home');
  await back();
  expect(route()).toBe('CardUpi');
  expect(asked()).toEqual(['?request_id=r%201']);
});

it('also when the phone had closed the app', async () => {
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(BACK);
  await start();
  expect(route()).toBe('CardUpi');
  expect(textOf()).toContain('Payment successful');
});

it('ignores the return link while nobody is logged in', async () => {
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(BACK);
  await start(false);
  expect(route()).toBe('Login');
  expect(asked()).toEqual([]);
});

it('offers UPI only with full KYC', async () => {
  kyc = 'min';
  await openCard();
  expect(find('Card transactions')).toBeDefined();
  expect(find('Pay by UPI')).toBeUndefined();
});
