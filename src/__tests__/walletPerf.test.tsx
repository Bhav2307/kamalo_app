/** The Wallet screen: its movement draws nothing in React, a new visit draws only what changed, and no entry comes in twice. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {makeStore} from '../app/store';
import {Enter} from '../components/atoms';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {WalletScreen} from '../screens/Wallet/WalletScreens';
import {setFetch} from '../services/apiClient';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer;
const txns = (from: number, to: number) => Array.from({length: to - from}, (_, i) => ({id: `W${from + i}`, ts: 1, title: `Row${from + i}`, amt: 1}));
const setWallet = (change: object) => act(async () => {store.dispatch({type: 'wallet/applyServer', payload: {...store.getState().wallet, ...change}});});
const props = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});
const wait = async (ms: number) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};

beforeEach(async () => {
  jest.useFakeTimers();
  setFetch(async () => ({ok: false, status: 404, json: async () => ({})}));
  store = makeStore();
  store.dispatch({type: 'app/hydrate', payload: {...store.getState(), auth: {...store.getState().auth, kyc: 'full'}, wallet: {bal: 1150.5, active: true, limit: 150000, txns: txns(1, 41)}}});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)('Wallet');});
  await wait(3000);
});
afterEach(() => {act(() => tree.unmount()); setFetch(null); jest.useRealTimers();});

const screen = () => tree.root.findByType(WalletScreen);
const own = () => screen().findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});

const drawn = (before: object[]) => own().filter(p => !before.includes(p)).map(p => [p.children].flat().join(''));
const entering = () => screen().findAllByType(Enter).filter(e => e.props.rise === 0 && e.props.delay !== null).length;

it('counts up to the exact balance, with paise', () => {
  expect(own().map(p => p.children)).toContain('₹1,150.50');
});
it('draws nothing after the entrance', async () => {
  const before = props();
  await wait(3000);
  expect(props().filter(p => !before.includes(p))).toEqual([]);
});
it('draws no text again when a visit brings the same wallet', async () => {
  const before = own();
  await setWallet({txns: txns(1, 41)});
  // Only the page title is drawn again.
  expect(drawn(before)).toEqual(['KAMALO Wallet']);
});
it('draws the new entry and the one that was first, and lets only the new one come in', async () => {
  expect(entering()).toBe(10);
  const before = own();
  await setWallet({txns: txns(0, 41)});
  expect(drawn(before).filter(c => c.startsWith('Row'))).toEqual(['Row0', 'Row1']);
  // The new entry gets its own start. The one that was first keeps the start it had, so it is not shown anew.
  expect(screen().findAllByType(Enter).filter(e => e.props.rise === 0).slice(0, 3).map(e => e.props.delay)).toEqual([300, 300, 345]);
});
it('does not let entries come in again when the list draws them anew', async () => {
  await setWallet({txns: []});
  await setWallet({txns: txns(1, 41)});
  expect(own().map(p => p.children)).toContain('Row1');
  expect(entering()).toBe(0);
});
