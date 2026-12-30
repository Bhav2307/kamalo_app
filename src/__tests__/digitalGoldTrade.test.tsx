/** Buying, selling, the receipt and the history. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore, persisted} from '../app/store';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {gramsInput} from '../features/digitalGold/math';
import {messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const RATES = 'GET /v1/gold/rates';
const BUY = 'POST /v1/gold/buy';
const SELL = 'POST /v1/gold/sell';
const TRADE = 'GET /v1/gold/transactions/GT1';
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: Tree;
const flush = async (ms = 100) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
/** Moves the clock forward at once, and then lets the countdown tick. Running every frame of minutes would take too long. */
const later = async (ms: number) => {jest.setSystemTime(Date.now() + ms); await flush(2100);};
const text = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
/** The screens below stay in the tree, so the home screen always counts as one. */
const poweredBy = () => text().split('Powered by: Augmont Gold For All').length - 1;
const find = (label: string, prop: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props[prop] === 'function').pop();
const press = async (label: string) => {await act(async () => {find(label, 'onPress')!.props.onPress({});}); await flush();};
const type = async (label: string, v: string) => {await act(async () => {find(label, 'onChangeText')!.props.onChangeText(v);}); await flush();};
const calls = (key: string) => server.seen.filter(c => `${c.method} ${c.path}` === key).map(c => c.body);
const route = () => navigationRef.getCurrentRoute()?.name;

const rates = (goldBuy = 7210, ms = 270000) => [200, {
  block_id: 'B1', valid_till: new Date(Date.now() + ms).toISOString(),
  gold: {buy: 7000, buy_with_gst: goldBuy, sell: 6800, buy_gst: 210}, silver: {buy: 90, buy_with_gst: 92.7, sell: 86, buy_gst: 2.7},
}] as [number, object];
const account = (o: object = {}) => {server.answers['GET /v1/gold'] = () => [200, {registered: true, kyc_status: 'approved', gold_grams: 0.0493, silver_grams: 2.1574, ...o}];};
const open = async (kyc = 'min') => {
  const profile = server.answers['GET /v1/profile'];
  server.answers['GET /v1/profile'] = b => {const [s, d] = profile(b) as [number, {user: object}]; return [s, {...d, user: {...d.user, kyc}}];};
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  await act(async () => {await store.dispatch(syncFromServer());});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Login" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await flush();
};
const trade = (o: object = {}) => ({trade_id: 'GT1', side: 'buy', metal: 'gold', grams: 0.0693, amount: 500, rate: 7000, status: 'SUCCESS', at: '2026-12-30T10:00:00Z', balance: 750, ...o});
const start = async (side: 'buy' | 'sell' = 'buy') => {await open(); await act(async () => {navigationRef.navigate('DigitalGold');}); await flush(); await press(side === 'buy' ? 'Buy' : 'Sell');};
const buy = async (amount = '500') => {await type('Amount in rupees', amount); await press('Continue');};
const offline = () => {throw new Error('offline');};

beforeAll(() => {jest.useFakeTimers();});
beforeEach(() => {server = createBackend(); setFetch(server.fetch); account(); server.answers[BUY] = () => [200, trade()]; server.answers[RATES] = () => rates();});
afterEach(() => {act(() => {tree?.unmount();});});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

describe('buying', () => {
  it('shows what it costs, buys once and shows the receipt', async () => {
    await start();
    expect(poweredBy()).toBe(2);
    await buy();
    // GST: 500 × 210 / 7210
    for (const part of ['₹500', '₹7,210 / g', '₹14.56', '0.0693 g']) {expect(text()).toContain(part);}
    expect(calls(BUY)).toHaveLength(0);
    await press('Buy for ₹500');
    expect(calls(BUY)).toEqual([{request_id: expect.any(String), metal: 'gold', amount: 500, block_id: 'B1'}]);
    expect(route()).toBe('GoldReceipt');
    for (const part of ['Bought 0.0693 g', '₹7,000 / g', 'GT1', 'Purity | 24K 999 Purity']) {expect(text()).toContain(part);}
    expect(poweredBy()).toBe(2);
    await act(async () => {navigationRef.goBack();});
    expect(route()).toBe('DigitalGold');
  });
  it('checks the amount and offers to add money, and keeps what was typed', async () => {
    await start();
    await buy('0');
    expect(text()).toContain('Minimum ₹1');
    await buy('2000');
    expect(text()).toContain(messages.walletBalance);
    await press('Add money');
    expect(route()).toBe('AddMoney');
    await act(async () => {navigationRef.goBack();});
    await flush();
    expect(find('Amount in rupees', 'onChangeText')!.props.value).toBe('2000');
    expect(calls(BUY)).toHaveLength(0);
  });
  it('refuses an amount that buys nothing', async () => {
    server.answers[RATES] = () => rates(15000);
    await start();
    await buy('1');
    expect(text()).toContain('This amount is too small');
  });
  it('asks again when the price changes during the last look', async () => {
    await start();
    await buy();
    server.answers[RATES] = () => {const [s, d] = rates(7300); return [s, {...d, block_id: 'B2'}];};
    await later(272000);
    expect(find('Buy for ₹500', 'onPress')).toBeUndefined();
    expect(text()).toContain('₹7,300 / g');
    await press('Accept new price');
    expect(calls(BUY)).toHaveLength(0);
    await press('Buy for ₹500');
    expect(calls(BUY)).toEqual([expect.objectContaining({block_id: 'B2'})]);
  });
  it('gets a new price and asks again when the server says that it has expired', async () => {
    await start();
    await buy();
    server.answers[BUY] = () => [409, {field: 'block_id'}, 'The price has changed. Check it and try again.'];
    server.answers[RATES] = () => {const [s, d] = rates(); return [s, {...d, block_id: 'B2'}];};
    await press('Buy for ₹500');
    await flush(1100);
    expect(text()).toContain('The price has changed. Check it and try again.');
    // Also when the new price is the same.
    expect(find('Buy for ₹500', 'onPress')).toBeUndefined();
    await press('Accept new price');
    server.answers[BUY] = () => [200, trade()];
    await press('Buy for ₹500');
    const [a, b] = calls(BUY) as any[];
    expect([a.block_id, b.block_id]).toEqual(['B1', 'B2']);
    expect(a.request_id).not.toBe(b.request_id);
  });
  it('shows an unclear trade as confirming and repeats the same one', async () => {
    await start();
    await buy();
    server.answers[BUY] = offline;
    await press('Buy for ₹500');
    expect(text()).toContain(messages.tradeUnknown);
    expect(find('Amount in rupees', 'onChangeText')).toBeUndefined();
    expect(persisted(store.getState()).digitalGold.openTrade).toBeDefined();
    await act(async () => {navigationRef.goBack();});
    await flush();
    expect(find('Buy', 'onPress')).toBeUndefined();
    await press('Confirming your last trade');
    server.answers[BUY] = () => [200, trade()];
    await press('Check again');
    const [a, b] = calls(BUY);
    expect(b).toEqual(a);
    expect(route()).toBe('GoldReceipt');
  });
  it('shows why a trade failed', async () => {
    server.answers[BUY] = () => [422, trade({status: 'FAILED'}), 'Augmont refused this trade'];
    await start();
    await buy();
    await press('Buy for ₹500');
    expect(text()).toContain('Not done');
    expect(text()).toContain('Augmont refused this trade');
    expect(find('Show invoice', 'onPress')).toBeUndefined();
  });
  it('goes back to the form with the message when the server refuses', async () => {
    server.answers[BUY] = () => [422, {}, 'Maximum for today reached'];
    await start();
    await buy();
    await press('Buy for ₹500');
    expect(text()).toContain('Maximum for today reached');
    expect(find('Amount in rupees', 'onChangeText')!.props.value).toBe('500');
  });
  it('does not pull the user back when they left before the answer', async () => {
    let answer!: () => void;
    const fetch = server.fetch;
    setFetch(async (u, i) => {if (u.endsWith('/gold/buy')) {await new Promise<void>(r => {answer = r;});} return fetch(u, i);});
    await start();
    await buy();
    await press('Buy for ₹500');
    await act(async () => {navigationRef.goBack();});
    await act(async () => {answer();});
    await flush();
    expect(route()).toBe('DigitalGold');
    expect(store.getState().notifications.toast).toBe(messages.tradeDone);
  });
});

describe('selling', () => {
  it('takes at most four decimals', () => {
    expect(['1.23456', '1,5', '1.2.3', 'a2g', '.5', ''].map(gramsInput)).toEqual(['1.2345', '1.5', '1.2', '2', '.5', '']);
  });
  it('sells silver by grams, up to what is held', async () => {
    server.answers[SELL] = () => [200, trade({side: 'sell', metal: 'silver', grams: 2, amount: 172, rate: 86})];
    await start('sell');
    await act(async () => {tree.root.findAll(n => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function')[1].props.onPress();});
    await type('Weight in grams', '3');
    await press('Continue');
    expect(text()).toContain('You have 2.1574 g');
    await press('Sell all');
    expect(find('Weight in grams', 'onChangeText')!.props.value).toBe('2.1574');
    await type('Weight in grams', '2');
    await press('Continue');
    expect(text()).toContain('₹172');
    await press('Sell 2 g');
    expect(calls(SELL)).toEqual([{request_id: expect.any(String), metal: 'silver', grams: 2, block_id: 'B1'}]);
    expect(text()).toContain('Sold 2 g');
    expect(text()).not.toContain('Purity | 24K');
  });
});

describe('receipt and history', () => {
  const history = async () => {await open(); await act(async () => {navigationRef.navigate('GoldHistory');}); await flush();};
  it('asks about a pending trade when it is opened, and updates the list', async () => {
    server.answers['GET /v1/gold/transactions'] = () => [200, [trade({status: 'PENDING'})]];
    server.answers[TRADE] = () => [200, trade()];
    await history();
    expect(text()).toContain('Confirming');
    await press('Buy · Digital Gold');
    expect(calls(TRADE)).toHaveLength(1);
    expect(text()).toContain('Bought 0.0693 g');
    server.answers['GET /v1/gold/transactions'] = () => [200, [trade()]];
    await act(async () => {navigationRef.goBack();});
    await flush();
    expect(text()).not.toContain('Confirming');
  });
  it('lets go of the open trade when its receipt shows the result', async () => {
    server.answers[BUY] = () => [202, trade({status: 'PENDING'})];
    server.answers['GET /v1/gold/transactions'] = () => [200, [trade({status: 'PENDING'})]];
    await start();
    await buy();
    await press('Buy for ₹500');
    expect(store.getState().digitalGold.openTrade?.tradeId).toBe('GT1');
    server.answers[TRADE] = () => [200, trade()];
    await act(async () => {navigationRef.navigate('GoldHistory');});
    await flush();
    await press('Buy · Digital Gold');
    expect(store.getState().digitalGold.openTrade).toBeUndefined();
    expect(calls(BUY)).toHaveLength(1);
  });
  it('loads more pages without repeating a trade', async () => {
    const page = (from: number) => Array.from({length: 20}, (_, i) => trade({trade_id: `T${from + i}`, amount: 1000 + from + i}));
    let n = 0;
    server.answers['GET /v1/gold/transactions'] = () => [200, ++n === 1 ? page(0) : page(19).slice(0, 5)];
    await history();
    await press('Show more');
    expect(text().match(/₹1,0\d\d/g)).toHaveLength(24);
    expect(find('Show more', 'onPress')).toBeUndefined();
  });
  it('shows the invoice, or that there is none yet', async () => {
    server.answers['GET /v1/gold/transactions'] = () => [200, [trade()]];
    server.answers[`${TRADE}/invoice`] = () => [200, {invoiceNumber: 'SANDBOX', invoice_date: '30-12-2026', nested: {a: 1}, empty: null}];
    await history();
    await press('Buy · Digital Gold');
    await press('Show invoice');
    expect(text()).toContain('Invoice number | SANDBOX | Invoice date | 30-12-2026');
    expect(text()).not.toContain('Nested');
    server.answers[`${TRADE}/invoice`] = () => [200, {}];
    await act(async () => {navigationRef.goBack();});
    await flush();
    await press('Buy · Digital Gold');
    await press('Show invoice');
    expect(text()).toContain('The invoice is not ready yet.');
  });
});
