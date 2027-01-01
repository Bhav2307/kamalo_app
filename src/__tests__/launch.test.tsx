/** A product launch: the wheel, the discount at checkout, the lucky draw and its message. The launch is a real answer of the test server. */
import React from 'react';
import {Animated, Image} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {isExpiring, keepLink} from '../utils/picture';
import {toLaunch} from '../features/launch/api';
import {loadLaunches, refreshLaunchesOnTime, spinForDiscount} from '../features/launch/thunks';
import {loadHome} from '../features/home/thunks';
import {toNotice} from '../features/sync/mappers';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {LaunchScreen} from '../screens/Launch/LaunchScreen';
import {timeParts, timeTag} from '../screens/Launch/parts';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {linkFromData} from '../services/push';
import {translate} from '../utils/i18n';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const NOW = Date.parse('2027-01-01T09:55:14.766Z');
const ID = 'LNT4FSDN5444';
const sample = () => ({
  id: ID, title: 'This week', status: 'live', starts_at: '2027-01-01T09:54:14.604Z', ends_at: '2027-01-10T18:30:00.000Z',
  product: {id: 'headphones', name: 'Headphones', price: 1000, old_price: 1200, image: null as string | null, art: 'box'}, max_discount_pct: 40,
  slices: [{percent: 10, chance_percent: 40}, {percent: 20, chance_percent: 30}, {percent: 30, chance_percent: 20}, {percent: 40, chance_percent: 10}],
  draw: {prize: 'Smart watch', winners: 1, drawn_at: null as string | null, names: [] as string[]},
  me: {spin: null as number | null, can_spin: true, discount_used: false, price: 1000, entered: false, won: false},
});
let launch: ReturnType<typeof sample>;
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer | null = null;
const calls = (method: string, path: string) => server.seen.filter(c => c.method === method && c.path === path);
const spins = () => calls('POST', `/v1/launches/${ID}/spin`).length;
const flush = async (ms = 50) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const text = () => tree!.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const button = (label: string) => tree!.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function').pop();
const press = async (label: string) => {
  const hit = button(label);
  if (!hit) {throw new Error(`Nothing to press: ${label} in ${text()}`);}
  await act(async () => {hit.props.onPress({});});
  await flush();
};
const go = async (name: string, params?: object) => {await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);}); await flush();};
const mount = async () => {
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await flush();
};
const won = (percent: number) => {Object.assign(launch.me, {spin: percent, can_spin: false, price: 1000 - percent * 10});};
const mine = () => store.getState().launch.items[0].me;

beforeEach(async () => {
  jest.useFakeTimers({now: NOW});
  launch = sample();
  server = createBackend();
  const time = () => new Date().toISOString();
  server.answers['GET /v1/launches'] = () => [200, JSON.parse(JSON.stringify({server_time: time(), items: [launch]}))];
  server.answers[`GET /v1/launches/${ID}`] = () => [200, JSON.parse(JSON.stringify({...launch, server_time: time()}))];
  server.answers[`POST /v1/launches/${ID}/spin`] = () => {won(30); return [200, {slice: 2, percent: 30, price: 700, ends_at: launch.ends_at}];};
  server.answers['POST /v1/payments/quote'] = b => (b.product === 'headphones' && launch.me.spin
    ? [200, {amount: 700, platform_fee: 0, fee_gst: 0, total: 700, coins_to_earn: 210, launch: {id: ID, percent: 30, discount: 300}, wallet: {active: true, balance: 800}, methods: [{id: 'wallet', label: 'KAMALO Wallet'}]}]
    : [200, {amount: 1000, total: 1000, coins_to_earn: 300, methods: [{id: 'upi', label: 'UPI'}]}]);
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(loadHome());
  await store.dispatch(syncFromServer());
});
afterEach(() => {if (tree) {act(() => tree!.unmount()); tree = null;} setFetch(null); setTokenProvider(() => null); jest.useRealTimers(); jest.restoreAllMocks();});

const link = (at: string, file = 'a') => `https://assets.test/${file}.jpeg?X-Amz-Date=20270101T${at}Z&X-Amz-Expires=3600&X-Amz-Signature=${at}`;
const pictures = () => tree!.root.findAll(n => n.type === Image && n.props.source?.uri).map(n => n.props.source.uri);

describe('data', () => {
  it('keeps the link of a picture while it works', () => {
    const old = link('095500');
    expect(keepLink(old, link('101500'))).toBe(old);
    expect(keepLink(old, link('105000'))).toBe(link('105000'));
    expect(keepLink(old, link('101500', 'b'))).toBe(link('101500', 'b'));
    expect(keepLink(old, null)).toBeNull();
    expect(keepLink(undefined, old)).toBe(old);
    expect([isExpiring(old, Date.parse('2027-01-01T10:10:00Z')), isExpiring(old, Date.parse('2027-01-01T10:50:00Z')), isExpiring(null, 0), isExpiring('https://x.test/a.png', 0)]).toEqual([false, true, false, false]);
  });
  it('drops a launch without a product, and sells nothing for an unknown status', () => {
    expect(toLaunch({id: 'x'})).toBeNull();
    expect(toLaunch({...sample(), status: 'new-word', draw: null})).toMatchObject({status: 'off', draw: null});
  });
  it('keeps no discount apart from not spun', () => {
    expect(toLaunch({...sample(), me: {spin: 0}})!.me.spin).toBe(0);
    expect(toLaunch(sample())!.me.spin).toBeNull();
  });
  it('finds the result when the answer of the spin is lost, without a second spin', async () => {
    server.answers[`POST /v1/launches/${ID}/spin`] = () => {won(20); return [503, {}, 'x'];};
    expect((await store.dispatch(spinForDiscount(ID))).payload).toEqual({slice: 1, percent: 20});
    expect(spins()).toBe(1);
    expect(mine()).toMatchObject({spin: 20, canSpin: false, price: 800});
  });
  it('shows the earlier result after a 409, and the reason when there is none', async () => {
    server.answers[`POST /v1/launches/${ID}/spin`] = () => [409, {}, 'The launch is not running'];
    expect((await store.dispatch(spinForDiscount(ID))).payload).toBe('The launch is not running');
    won(40);
    expect((await store.dispatch(spinForDiscount(ID))).payload).toEqual({slice: 3, percent: 40});
  });
  it('ignores a list that was asked for before the spin', async () => {
    const old = JSON.parse(JSON.stringify(launch));
    server.answers['GET /v1/launches'] = () => [200, {items: [old]}];
    const late = store.dispatch(loadLaunches());
    await store.dispatch(spinForDiscount(ID));
    await late;
    expect(mine().spin).toBe(30);
  });
  it('reads the launches again only when one has started or ended', () => {
    const before = calls('GET', '/v1/launches').length;
    store.dispatch(refreshLaunchesOnTime());
    expect(calls('GET', '/v1/launches')).toHaveLength(before);
    jest.setSystemTime(Date.parse(launch.ends_at) + 1);
    store.dispatch(refreshLaunchesOnTime());
    expect(calls('GET', '/v1/launches')).toHaveLength(before + 1);
  });
  it('forgets the launches on sign-out', () => {
    store.dispatch({type: 'auth/logout'});
    expect(store.getState().launch.items).toEqual([]);
  });
  it('opens the launch from the message and from the push', () => {
    const notice = (ref?: string) => toNotice({id: 'N1', cat: 'offers', title: 't', body: 'b', read: false, at: '2027-01-01T00:00:00Z', target: {screen: 'launch', ref}});
    expect(notice(ID).link).toEqual({screen: 'Launch', params: {id: ID}});
    expect(notice().link).toBeUndefined();
    expect(linkFromData({screen: 'Launch', params: `{"id":"${ID}"}`, ref: ID})).toEqual({screen: 'Launch', params: {id: ID}});
  });
  it('writes the time left, also in Hindi', () => {
    expect(timeParts(86400 * 9 + 14710).map(([n]) => n)).toEqual(['9', '04', '05', '10']);
    const l = toLaunch(sample())!;
    expect([timeTag(l, NOW), timeTag({...l, status: 'drawn'}, NOW)]).toEqual(['Ends in 9 days', 'Winners announced']);
    expect(timeTag(l, l.endsAt - 3600000)).toMatch(/^Ends at /);
    expect(translate('Ends in 9 days', 'hi')).toBe('9 दिन में खत्म');
    expect(translate('Launch discount · 30%', 'hi')).toBe('लॉन्च छूट · 30%');
  });
});

describe('screens', () => {
  it('goes from Home to the wheel, and keeps the result secret until the wheel stands', async () => {
    const timing = Animated.timing;
    jest.spyOn(Animated, 'timing').mockImplementation((v, c) => (c.duration === 4200
      ? {start: (cb?: (r: {finished: boolean}) => void) => {setTimeout(() => cb?.({finished: true}), 4200);}, stop: () => {}, reset: () => {}} as never : timing(v, c)));
    await mount(); await flush(1000);
    await press('SPIN THE WHEEL');
    expect(navigationRef.getCurrentRoute()).toMatchObject({name: 'Launch', params: {id: ID}});
    expect(text()).toContain('40% chance');
    await press('SPIN'); await flush(1000);
    expect(mine().spin).toBe(30);
    // Home lies behind it and may know already.
    const here = JSON.stringify(tree!.root.findByType(LaunchScreen).findAll(n => (n.type as unknown) === 'Text').map(n => n.props.children));
    expect(here).not.toContain('You won');
    expect(here).not.toContain('₹700');
    await flush(6000);
    expect(text()).toContain('You won 30% off');
    expect(button('SPIN')).toBeUndefined();
    expect(button('BUY NOW · ₹700')).toBeDefined();
    expect(spins()).toBe(1);
  });
  it('pays the discounted price from a wallet that does not hold the full one', async () => {
    won(30);
    server.answers['GET /v1/wallet'] = () => [200, {active: true, balance: 800}];
    server.answers['POST /v1/payments/intents'] = () => [201, {intent_id: 'PI1', amount: 700, payable: 700, total: 700}];
    server.answers['POST /v1/payments/confirm'] = () => {launch.me.entered = true; return [200, {status: 'SUCCESS', order: server.order({kind: 'product', amount: 700, coins: 210}), coins_credited: 210}];};
    await store.dispatch(syncFromServer());
    await mount(); await go('Launch', {id: ID});
    await press('BUY NOW · ₹700');
    expect(calls('POST', '/v1/payments/quote').pop()!.body).toEqual({purpose: 'product', product: 'headphones'});
    for (const t of ['₹1,000', 'Launch discount · 30%', '-₹300', 'You will earn 210 Coins']) {expect(text()).toContain(t);}
    await press('PAY ₹700'); await flush(500);
    expect(calls('POST', '/v1/payments/intents').pop()!.body).toMatchObject({name: 'Test User', product: 'headphones', method: 'wallet'});
    expect(text()).toContain('₹700 paid');
    await press('Done'); await flush(500);
    expect(text()).toContain('You are in the lucky draw');
  });
  it('shows the full price before paying when the discount has ended after the quote', async () => {
    won(30);
    server.answers['POST /v1/payments/quote'] = () => [200, {amount: 700, total: 700, launch: {id: ID, percent: 30, discount: 300}, methods: [{id: 'upi', label: 'UPI'}]}];
    server.answers['POST /v1/payments/intents'] = () => [201, {intent_id: 'PI1', amount: 1000, payable: 1000, total: 1000}];
    await store.dispatch(loadLaunches());
    await mount(); await go('Launch', {id: ID});
    await press('BUY NOW · ₹700'); await press('PAY ₹700'); await flush(500);
    expect(calls('POST', '/v1/payments/confirm')).toHaveLength(0);
    expect(button('PAY ₹1,000')).toBeDefined();
    expect(text()).not.toContain('Launch discount');
  });
  it('shows no discount row when the quote has none', async () => {
    await mount(); await go('Payment', {request: {kind: 'product', title: 'Headphones', brand: null, amount: 1000, coins: 300, server: {purpose: 'product', product: 'headphones'}}});
    expect(text()).not.toContain('Launch discount');
    expect(button('PAY ₹1,000')).toBeDefined();
  });
  it('reads the launch again when its time is over', async () => {
    jest.setSystemTime(Date.parse(launch.ends_at) - 3000);
    await mount(); await go('Launch', {id: ID});
    expect(text()).toContain('Ends in | 0 | Days | 00 | Hours');
    launch.status = 'ended'; launch.me.can_spin = false;
    // The clock reaches zero first, and the launch is read a moment later.
    await flush(4000); await flush(2000);
    expect(tree!.root.findAllByType(LaunchScreen)).toHaveLength(1);
    expect(text()).toContain('The winners will be picked soon.');
    expect(button('BUY NOW · ₹1,000')).toBeUndefined();
  });
  it('shows the winners', async () => {
    Object.assign(launch, {status: 'drawn'}); Object.assign(launch.me, {can_spin: false, entered: true, won: true});
    Object.assign(launch.draw, {drawn_at: '2027-01-10T19:00:00Z', names: ['Asha']});
    await mount(); await go('Launch', {id: ID});
    expect(text()).toContain('You won the lucky draw!');
    expect(text()).toContain('Asha');
  });
  it('opens a launch that is not in the list, and says when one is gone', async () => {
    server.answers['GET /v1/launches'] = () => [200, {items: []}];
    await store.dispatch(loadLaunches());
    await mount(); await go('Launch', {id: ID});
    expect(text()).toContain('Headphones');
    await act(async () => {navigationRef.goBack();}); await flush();
    await go('Launch', {id: 'LNGONE'});
    expect(text()).toContain('This launch is not available any more.');
  });
  it('slides the cards on Home only when there is more than one', async () => {
    const sliders = () => tree!.root.findAll(n => n.props.horizontal === true && n.props.snapToInterval > 0 && typeof n.type !== 'string' && n.findAll(c => c.props.accessibilityLabel === 'SPIN THE WHEEL').length > 0);
    await mount(); await flush(1000);
    expect(sliders()).toHaveLength(0);
    server.answers['GET /v1/launches'] = () => [200, {items: [launch, {...launch, id: 'LN2', product: {...launch.product, id: 'watch', name: 'Watch'}}]}];
    await act(async () => {await store.dispatch(loadLaunches());}); await flush(1000);
    expect(sliders().length).toBeGreaterThan(0);
    await press('SPIN THE WHEEL');
    expect(navigationRef.getCurrentRoute()).toMatchObject({name: 'Launch', params: {id: 'LN2'}});
  });
  it('shows the picture on Home and on the launch, and the box when it does not load', async () => {
    await mount(); await flush(1000);
    expect(pictures()).toEqual([]);
    launch.product.image = link('095500');
    await act(async () => {await store.dispatch(loadLaunches());}); await flush(1000);
    expect(pictures()).toEqual([link('095500')]);
    launch.product.image = link('095600');
    await press('SPIN THE WHEEL');
    expect(pictures()).toEqual([link('095500'), link('095500')]);
    await act(async () => {tree!.root.findAll(n => n.type === Image && n.props.source?.uri).pop()!.props.onError();});
    expect(pictures()).toHaveLength(1);
  });
  it('shows nothing on Home without a launch', async () => {
    server.answers['GET /v1/launches'] = () => [200, {items: []}];
    await store.dispatch(loadLaunches());
    await mount(); await flush(1000);
    expect(text()).not.toContain('Product launch');
  });
});
