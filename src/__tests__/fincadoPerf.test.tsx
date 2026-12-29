/** The Fincado tab: its movement draws nothing in React, and a change draws only the section it concerns. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {makeStore} from '../app/store';
import {HOME_CONTENT} from '../data/catalog';
import {Pop, Reveal} from '../components/atoms';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {FincadoScreen} from '../screens/Fincado/FincadoScreen';
import {setFetch} from '../services/apiClient';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer;
const STEPS = ['Step0', 'Step1', 'Step2'];
const setRewards = (change: object) => act(async () => {store.dispatch({type: 'app/hydrate', payload: {...store.getState(), rewards: {...store.getState().rewards, ...change}}});});
const props = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});
const wait = async (ms: number) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};

beforeEach(async () => {
  jest.useFakeTimers();
  setFetch(async () => ({ok: false, status: 404, json: async () => ({})}));
  store = makeStore();
  HOME_CONTENT.drive = {...HOME_CONTENT.drive, steps: STEPS};
  store.dispatch({type: 'app/hydrate', payload: {...store.getState(), rewards: {
    ...store.getState().rewards, streak: 3, drive: [false, false, false],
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
  expect(own().filter(p => !before.includes(p)).map(p => [p.children].flat().join(''))).toEqual(['Your weekly streak', '4 weeks']);
});
it('draws only the step that is done, and its check pops up', async () => {
  const before = own();
  const pops = screen().findAllByType(Pop).map(p => p.props);
  await setRewards({drive: [false, true, false]});
  expect(own().filter(p => !before.includes(p)).map(p => p.children).filter(c => typeof c === 'string' && c.startsWith('Step'))).toEqual(['Step1']);
  expect(screen().findAllByType(Pop).map(p => p.props).filter(p => !pops.includes(p))).toHaveLength(1);
});
it('draws nothing again when a sync brings the same steps', async () => {
  const before = own();
  await setRewards({drive: [false, false, false]});
  expect(own().filter(p => !before.includes(p))).toEqual([]);
});
