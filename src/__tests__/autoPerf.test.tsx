/** The Auto tab: its movement draws nothing in React, and a switch draws only its own row and the totals. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {makeStore} from '../app/store';
import {Reveal, Toggle} from '../components/atoms';
import {autoActions} from '../features/auto/slice';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch} from '../services/apiClient';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer;
const mandates = () => Array.from({length: 10}, (_, i) => ({id: `M${i}`, n: `Mandate${i}`, amt: 1000, on: true, next: '1 Jan', history: []}));
const props = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});
const wait = async (ms: number) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const textOf = () => props().map(p => [p.children].flat().join('')).join(' | ');

beforeEach(async () => {
  jest.useFakeTimers();
  setFetch(async () => ({ok: false, status: 404, json: async () => ({})}));
  store = makeStore();
  store.dispatch(autoActions.applyServer(mandates()));
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)('Tabs', {screen: 'Auto'});});
  await wait(3000);
});
afterEach(() => {act(() => tree.unmount()); setFetch(null); jest.useRealTimers();});

it('counts up to the right totals', () => {
  expect(textOf()).toContain('₹10,000');
  expect(textOf()).toContain('5,000');
});
it('draws nothing while the blocks come in and after they end', async () => {
  const blocks = tree.root.findAllByType(Reveal).flatMap(r => r.findAll(n => typeof n.type === 'string' && !!n.props.onLayout));
  expect(blocks.length).toBeGreaterThan(6);
  await act(async () => {blocks.forEach(b => b.props.onLayout({nativeEvent: {layout: {x: 0, y: 100, width: 300, height: 50}}}));});
  const before = props();
  await wait(3000);
  expect(props().filter(p => !before.includes(p))).toEqual([]);
});
it('draws only the row that is switched, and the totals follow', async () => {
  const before = props();
  await act(async () => {tree.root.findAllByType(Toggle).find(t => t.props.label === 'Mandate2 on or off')!.props.onPress();});
  const drawn = props().filter(p => !before.includes(p)).map(p => p.children).filter(c => typeof c === 'string' && c.startsWith('Mandate'));
  expect(drawn).toEqual(['Mandate2']);
  await wait(2000);
  expect(textOf()).toContain('₹9,000');
});
it('draws no row again when a sync brings the same mandates', async () => {
  const before = props();
  await act(async () => {store.dispatch(autoActions.applyServer(mandates()));});
  // Only the heading of the list is drawn again.
  expect(props().filter(p => !before.includes(p)).map(p => p.children)).toEqual(['Your mandates']);
});
