/** The Profile screen: its movement draws nothing in React, and a change draws only the part it concerns. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {makeStore} from '../app/store';
import {Button, Reveal} from '../components/atoms';
import {ListItem} from '../components/molecules';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {ProfileScreen} from '../screens/Profile/ProfileScreens';
import {setFetch} from '../services/apiClient';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer;
const setAuth = (change: object) => act(async () => {store.dispatch({type: 'app/hydrate', payload: {...store.getState(), auth: {...store.getState().auth, ...change}}});});
const props = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});
const wait = async (ms: number) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};

beforeEach(async () => {
  jest.useFakeTimers();
  setFetch(async () => ({ok: false, status: 404, json: async () => ({})}));
  store = makeStore();
  store.dispatch({type: 'app/hydrate', payload: {...store.getState(), rewards: {
    ...store.getState().rewards,
    ledger: {entries: [], lots: [{id: 'l', amt: 12345, left: 12345, earned: 1, exp: Date.now() + 1e10, src: 'x'}]},
  }}});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)('Profile');});
  await wait(3000);
});
afterEach(() => {act(() => tree.unmount()); setFetch(null); jest.useRealTimers();});

const screen = () => tree.root.findByType(ProfileScreen);
const own = () => screen().findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});

const drawn = (before: object[]) => own().filter(p => !before.includes(p)).map(p => [p.children].flat().join(''));

it('shows every group and counts up to the right number of Coins', () => {
  const all = own().map(p => p.children);
  expect(all).toEqual(expect.arrayContaining(['12,345', 'ACCOUNT', 'SERVICES', 'REWARDS', 'ACTIVITY', 'MONEY', 'SUPPORT', 'Log out']));
});
it.each([
  ['Travel', 'Travel'], ['Pay bills & recharge', 'Bills'], ['Digital Gold', 'DigitalGold'], ['Vouchers', 'Vouchers'],
  ['Treasure Hunt', 'Hunt'], ['Refer & Earn', 'ReferSheet'], ['My trips', 'MyTrips'],
])('opens %s from the menu', async (title, route) => {
  const row = screen().findAllByType(ListItem).find(r => r.props.title === title);
  await act(async () => {row?.props.onPress();});
  expect(navigationRef.getCurrentRoute()?.name).toBe(route);
});
it('draws nothing while the blocks come in and after they end', async () => {
  const blocks = screen().findAllByType(Reveal).flatMap(r => r.findAll(n => typeof n.type === 'string' && !!n.props.onLayout));
  expect(blocks.length).toBeGreaterThan(5);
  await act(async () => {blocks.forEach(b => b.props.onLayout({nativeEvent: {layout: {x: 0, y: 100, width: 300, height: 50}}}));});
  const before = props();
  await wait(3000);
  expect(props().filter(p => !before.includes(p))).toEqual([]);
});
it('draws only the KYC row and the wallet row when KYC moves on', async () => {
  const before = own();
  await setAuth({kyc: 'min'});
  expect(drawn(before)).toEqual(['KYC', 'Minimum done', 'KAMALO Wallet', 'Active']);
});
it('draws nothing when a part of the user changes that is not shown', async () => {
  const before = own();
  await setAuth({interests: ['x'], status: 'loading'});
  expect(drawn(before)).toEqual([]);
});
it('keeps Log out outside of Reveal, where it would stay half visible', () => {
  const inside = screen().findAllByType(Reveal).flatMap(r => r.findAllByType(Button));
  expect(screen().findAllByType(Button).map(b => b.props.label)).toEqual(['Log out']);
  expect(inside).toEqual([]);
});
