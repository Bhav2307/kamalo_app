/** Long lists draw only what is near the screen, a change draws only what it concerns, and the camera runs only when it is seen. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {makeStore} from '../app/store';
import {Reveal} from '../components/atoms';
import {applyCatalog} from '../features/home/catalog';
import {homeActions} from '../features/home/slice';
import {loadHome} from '../features/home/thunks';
import {noticeActions} from '../features/notifications/slice';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch} from '../services/apiClient';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
const {Camera} = require('react-native-camera-kit');

const N = 100;
const many = <T, >(make: (i: number) => T): T[] => Array.from({length: N}, (_, i) => make(i));
let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer;
const texts = () => tree.root.findAll(n => (n.type as unknown) === 'Text');
const textOf = () => texts().map(n => [n.props.children].flat().join('')).join(' | ');
const rows = () => new Set(textOf().match(/Row\d+/g)).size;
const changed = (before: object[]) => texts().map(n => n.props).filter(p => !before.includes(p)).length;
const props = () => texts().map(n => n.props as object);
const wait = async (ms = 50) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const go = async (name: string, params?: object) => {
  await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);});
  await wait();
};

beforeEach(async () => {
  jest.useFakeTimers();
  setFetch(async () => ({ok: false, status: 404, json: async () => ({})}));
  store = makeStore();
  store.dispatch({type: 'app/hydrate', payload: {
    auth: {...store.getState().auth, kyc: 'full'},
    orders: {...store.getState().orders, items: many(i => ({id: `O${i}`, ts: 1, kind: 'bill', title: `Row${i}`, brand: null, amount: 10, coins: 1, status: 'success', method: 'UPI'}))},
    wallet: {bal: 5, active: true, txns: many(i => ({id: `W${i}`, ts: 1, title: `Row${i}`, amt: 1}))},
    notifications: {...store.getState().notifications, items: many(i => ({id: `N${i}`, ts: 1, cat: 'coins', title: `Row${i}`, body: 'b', read: false}))},
    rewards: {...store.getState().rewards, ledger: {
      entries: many(i => ({id: `${i}`, ts: 1, kind: 'earn', coins: 1, desc: `Row${i}`, lots: []})),
      lots: many(i => ({id: `${i}`, amt: 9, left: 9, earned: 1, exp: Date.now() + 1e9 + i, src: `Row${i}`})),
    }},
  }});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await wait();
});
afterEach(() => {act(() => tree.unmount()); setFetch(null); jest.useRealTimers();});

describe('long lists', () => {
  it.each(['Orders', 'Transactions', 'Ledger', 'Wallet', 'Notifications'])('%s starts with a few rows only', async name => {
    await go(name);
    expect(rows()).toBeGreaterThan(5);
    expect(rows()).toBeLessThan(N / 2);
  });
  it('shows the lots, the first to expire on top, after switching the ledger', async () => {
    await go('Ledger');
    const tab = tree.root.findAll(n => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function' && n.findAll(x => x.props.children === 'Coin lots (FIFO)').length > 0);
    await act(async () => {tab[tab.length - 1].props.onPress();});
    expect(textOf()).toContain('Used first');
    expect(rows()).toBeLessThan(N / 2);
  });
  it('draws only one row again when one notice is read', async () => {
    await go('Notifications');
    const before = props();
    await act(async () => {store.dispatch(noticeActions.markRead('N2'));});
    const drawn = props().filter(p => !before.includes(p)).map(p => (p as {children?: unknown}).children).filter(c => typeof c === 'string' && c.startsWith('Row'));
    expect(drawn).toEqual(['Row2']);
  });
});

describe('Shop', () => {
  const offer = (i: number) => ({id: `x${i}`, brand: `Brand${i}`, category: i % 2 ? 'Food' : 'Fuel', spend: 100, save: i, coins: 50 - i, giftcard: false, sponsored: false, letter: 'B', cta: 'GO'});
  beforeEach(async () => {
    applyCatalog({offers: Array.from({length: 12}, (_, i) => offer(i)), categories: {shop: ['Hot', 'Food', 'Fuel'], mart: ['Deals']}});
    await act(async () => {store.dispatch(loadHome.fulfilled(1, ''));});
    await go('Tabs', {screen: 'Shop'});
  });
  it('filters by text and by category', async () => {
    await act(async () => {store.dispatch(homeActions.setShopQuery('brand11'));});
    await wait();
    // Home is still mounted and shows the first eight, so only later ones tell what the Shop shows.
    expect(textOf()).toContain('Brand11');
    expect(textOf()).not.toContain('Brand9');
    await act(async () => {store.dispatch(homeActions.setShopCat('Food'));});
    await wait();
    expect(textOf()).toContain('Brand9');
    expect(textOf()).not.toContain('Brand10');
  });
  it('does not draw the Shop again while typing in the search of Home', async () => {
    const shop = () => tree.root.findAll(n => n.props.placeholder === 'Search brands or categories').map(n => n.props);
    const before = props();
    const box = shop();
    await act(async () => {store.dispatch(homeActions.setSearch('zzzz'));});
    expect(changed(before)).toBeLessThan(5);
    expect(shop().every((p, i) => p === box[i])).toBe(true);
  });
  it('draws nothing while its entrance animations run and after they end', async () => {
    // The coin counter of Home is still mounted, and it counts in JS. Let it end first.
    await wait(2000);
    await act(async () => {store.dispatch(homeActions.setShopMode('offline'));});
    await act(async () => {store.dispatch(homeActions.setShopMode('online'));});
    // The test renderer measures nothing, and the blocks wait for their position before they come in.
    const blocks = tree.root.findAllByType(Reveal).flatMap(r => r.findAll(n => typeof n.type === 'string' && !!n.props.onLayout));
    expect(blocks.length).toBeGreaterThan(8);
    await act(async () => {blocks.forEach(b => b.props.onLayout({nativeEvent: {layout: {x: 0, y: 100, width: 300, height: 50}}}));});
    const before = props();
    await wait(3000);
    expect(props().filter(p => !before.includes(p))).toEqual([]);
  });
  it('draws only the two chips that change when a category is picked', async () => {
    const chips = () => tree.root.findAll(n => (n.type as unknown) === 'Text' && ['Hot', 'Food', 'Fuel'].includes(n.props.children)).map(n => n.props);
    const before = chips();
    expect(before).toHaveLength(3);
    await act(async () => {store.dispatch(homeActions.setShopCat('Food'));});
    expect(chips().filter(p => !before.includes(p)).map(p => p.children)).toEqual(['Hot', 'Food']);
  });
  it('switches between offers and merchants', async () => {
    await act(async () => {store.dispatch(homeActions.setShopMode('offline'));});
    await wait();
    expect(textOf()).toContain('Nearby merchants');
    expect(textOf()).not.toContain('Brand11');
    await act(async () => {store.dispatch(homeActions.setShopMode('online'));});
    await wait();
    expect(textOf()).toContain('Brand11');
  });
  it('keeps the offers that still match while typing', async () => {
    const before = props();
    await act(async () => {store.dispatch(homeActions.setShopQuery('brand'));});
    await wait();
    // Every offer matches, so at most the three best options are drawn again.
    expect(changed(before)).toBeLessThan(12);
  });
});

it('runs the camera only while the scanner is on screen', async () => {
  const cameras = () => tree.root.findAllByType(Camera).length;
  await go('Scanner');
  expect(cameras()).toBe(1);
  await go('UpiPay', {pa: 'a@upi', pn: 'A'});
  expect(cameras()).toBe(0);
  await act(async () => {navigationRef.goBack();});
  await wait();
  expect(cameras()).toBe(1);
});
