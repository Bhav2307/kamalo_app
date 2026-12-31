/** The Fincado tab: its movement draws nothing in React, and a change draws only the section it concerns. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {makeStore} from '../app/store';
import {Reveal} from '../components/atoms';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {FincadoScreen} from '../screens/Fincado/FincadoScreen';
import {setFetch} from '../services/apiClient';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer;
const setRewards = (change: object) => act(async () => {store.dispatch({type: 'app/hydrate', payload: {...store.getState(), rewards: {...store.getState().rewards, ...change}}});});
const props = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});
const wait = async (ms: number) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};

beforeEach(async () => {
  jest.useFakeTimers();
  setFetch(async () => ({ok: false, status: 404, json: async () => ({})}));
  store = makeStore();
  store.dispatch({type: 'app/hydrate', payload: {...store.getState(), rewards: {
    ...store.getState().rewards, streak: 3,
    ledger: {entries: [], lots: [{id: 'l', amt: 12345, left: 12345, earned: 1, exp: Date.now() + 1e10, src: 'x'}]},
  }}});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)('Tabs', {screen: 'Fincado'});});
  await wait(3000);
});
afterEach(() => {act(() => tree.unmount()); setFetch(null); jest.useRealTimers();});

const screen = () => tree.root.findByType(FincadoScreen);
const own = () => screen().findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});

it('counts up to the right number of Coins', () => {
  expect(own().map(p => p.children)).toContain('12,345');
});
it('draws nothing while the blocks come in and after they end', async () => {
  const blocks = screen().findAllByType(Reveal).flatMap(r => r.findAll(n => typeof n.type === 'string' && !!n.props.onLayout));
  expect(blocks.length).toBeGreaterThan(9);
  await act(async () => {blocks.forEach(b => b.props.onLayout({nativeEvent: {layout: {x: 0, y: 100, width: 300, height: 50}}}));});
  const before = props();
  await wait(3000);
  expect(props().filter(p => !before.includes(p))).toEqual([]);
});
it('draws only the streak when the streak changes', async () => {
  const before = own();
  await setRewards({streak: 4});
  expect(own().filter(p => !before.includes(p)).map(p => [p.children].flat().join(''))).toEqual(['Your streak', '4 days']);
});
it('draws nothing again when a sync brings the same numbers', async () => {
  const before = own();
  await setRewards({streak: 3});
  expect(own().filter(p => !before.includes(p))).toEqual([]);
});
