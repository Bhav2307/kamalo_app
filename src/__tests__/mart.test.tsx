/** KAMALO Mart: the photo or drawing of a product, its sheet, and paying for it. */
import React from 'react';
import {Image} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {ProductArt} from '../components/atoms/ProductArt';
import {HERO, PRODUCTS} from '../data/catalog';
import {applyCatalog} from '../features/home/catalog';
import {loadHome, refreshPicturesOnTime} from '../features/home/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {percentOff} from '../utils/format';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const link = (at: string) => `https://assets.test/a.jpeg?X-Amz-Date=20270101T${at}Z&X-Amz-Expires=3600`;
let signed: string;
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer | null = null;
const flush = async (ms = 50) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const text = () => tree!.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const press = async (label: string) => {
  const hit = tree!.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function').pop();
  if (!hit) {throw new Error(`Nothing to press: ${label} in ${text()}`);}
  await act(async () => {hit.props.onPress({});});
  await flush();
};
const photos = () => tree!.root.findAll(n => n.type === Image && n.props.source?.uri);
const arts = () => tree!.root.findAll(n => n.type === (ProductArt as unknown as {type: unknown}).type).map(n => n.props.art);

beforeEach(async () => {
  jest.useFakeTimers({now: Date.parse('2027-01-01T10:00:00Z')});
  signed = link('100000');
  server = createBackend();
  server.answers['GET /v1/catalog/products'] = () => [200, {items: [
    {id: 'earbuds', name: 'Earbuds', category: 'Electronics', price: 1499, old_price: 1699, coins: 500, art: 'earbuds', image: null},
    {id: '0001', name: 'Airpods', category: 'Electronics', price: 1500, old_price: 1500, coins: 150, art: '', image: signed}]}];
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(loadHome());
  await store.dispatch(syncFromServer());
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await flush(1000);
});
afterEach(() => {act(() => tree!.unmount()); tree = null; setFetch(null); setTokenProvider(() => null); jest.useRealTimers(); PRODUCTS.length = 0; HERO.length = 0;});

it('shows the photo of a product, or its drawing', async () => {
  expect(photos().map(n => n.props.source.uri)).toEqual([signed]);
  expect(arts()).toEqual(['earbuds']);
  expect(text()).toContain('11% off');
  expect(text()).not.toContain('0% off');
  await act(async () => {photos()[0].props.onError();});
  expect(arts()).toHaveLength(2);
});
it('goes from the card to the payment, with the code and the picture of the product', async () => {
  await press('Earbuds');
  expect(text()).toContain('You save');
  await press('BUY NOW · ₹1,499');
  expect(server.seen.filter(c => c.path === '/v1/payments/quote').pop()!.body).toEqual({purpose: 'product', product: 'earbuds'});
  expect(arts()).toEqual(['earbuds', 'earbuds']);
});
it('renews the link of a photo only shortly before it expires', async () => {
  const loads = () => server.seen.filter(c => c.path === '/v1/catalog/products').length;
  const before = loads();
  signed = link('101000');
  await act(async () => {await store.dispatch(loadHome());});
  expect(PRODUCTS[1].image).toBe(link('100000'));
  store.dispatch(refreshPicturesOnTime());
  expect(loads()).toBe(before + 1);
  signed = link('105500');
  jest.setSystemTime(Date.parse('2027-01-01T10:55:00Z'));
  await act(async () => {store.dispatch(refreshPicturesOnTime());}); await flush();
  expect(PRODUCTS[1].image).toBe(signed);
});
it('shows a banner that has only a title and an image, in the order of the server', async () => {
  server.answers['GET /v1/home/banners'] = () => [200, {items: [
    {id: 'fuel', title: 'Fuel karo.\nCoins kamalo.', kicker: 'DEAL', text: 'Save', tag: '', cta: 'GET', art: 'fuel', image: null, color: 'sunset', action: 'offer:hp'},
    {id: 'HAGS123', title: 'Kamalo Banner', kicker: '', text: '', tag: '', cta: 'USE NOW', art: '', image: 'https://assets.test/banner.png', color: 'sunset', action: 'offer:blk'},
    {id: 'none', title: '', image: null}]}];
  await act(async () => {await store.dispatch(loadHome());}); await flush();
  expect(HERO.map(h => h.k)).toEqual(['fuel', 'HAGS123']);
  const banner = () => photos().filter(n => n.props.source.uri.endsWith('banner.png'));
  expect(banner()).toHaveLength(1);
  expect(text()).toContain('Fuel karo.\nCoins kamalo.');
  await act(async () => {banner()[0].props.onError();});
  expect(banner()).toHaveLength(0);
  expect(text()).toContain('Kamalo Banner');
  await press('USE NOW');
  expect(navigationRef.getCurrentRoute()).toMatchObject({name: 'OfferSheet', params: {id: 'blk'}});
});
it('keeps the link of a banner image while it works', () => {
  const show = (image: string) => {applyCatalog({banners: [{id: 'b', title: 'B', image}]}); return HERO[0].image;};
  expect([show(link('100000')), show(link('101000')), show(link('105500'))]).toEqual([link('100000'), link('100000'), link('105500')]);
});
it('rounds a discount down, and finds none without a higher old price', () => {
  expect([percentOff({p: 1499, m: 1699}), percentOff({p: 5, m: 5}), percentOff({p: 5, m: 0})]).toEqual([11, 0, 0]);
});
