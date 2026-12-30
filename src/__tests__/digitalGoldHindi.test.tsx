/** Opens every Digital Gold screen in Hindi and looks for English that was left behind. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {AUGMONT_PAGES} from '../data/augmont';
import {LanguageContext} from '../hooks/language';
import {navigationRef} from '../navigation/ref';
import type {RootParams} from '../navigation/types';
import * as Ga from '../screens/DigitalGold/AddressScreens';
import * as Gd from '../screens/DigitalGold/DeliveryScreens';
import * as G from '../screens/DigitalGold/GoldScreens';
import {GoldInfoScreen} from '../screens/DigitalGold/InfoScreen';
import * as Gt from '../screens/DigitalGold/TradeScreens';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {translate} from '../utils/i18n';
import {messages} from '../utils/validators';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const Stack = createNativeStackNavigator<RootParams>();
const SCREENS = {
  DigitalGold: G.DigitalGoldScreen, GoldRegister: G.GoldRegisterScreen, GoldInfo: GoldInfoScreen, GoldTrade: Gt.GoldTradeScreen, GoldReceipt: Gt.GoldReceiptScreen, GoldHistory: Gt.GoldHistoryScreen,
  GoldCoins: Gd.GoldCoinsScreen, CoinCheckout: Gd.CoinCheckoutScreen, CoinOrder: Gd.CoinOrderScreen, CoinOrders: Gd.CoinOrdersScreen, GoldAddresses: Ga.GoldAddressesScreen, GoldAddressForm: Ga.GoldAddressFormScreen,
};
const COIN = {sku: 'S', name: 'सिक्का', metal: 'gold', grams: 0.5, purity: '99.9', price: 300, image: null};
const HOME = {id: 'A1', name: 'आशा', phone: '9000000777', address: 'पुणे', pincode: '411038'};
const trade = (o: object = {}) => ({trade_id: '11', side: 'buy', metal: 'gold', grams: 0.0693, amount: 500, rate: 7000, status: 'SUCCESS', ...o});
const order = (status: string) => ({order_id: '21', status, items: [{...COIN, quantity: 1}], gold_grams: 0.5, silver_grams: 10, charges: 300, address: HOME, courier: 'क', tracking_number: '1'});
/** Augmont asks for these words, and names and short forms stay as they are. */
const KEPT = /Digital Gold|Digital Silver|24K 999 Purity|Powered by:|Augmont|KAMALO|GST|PAN|KYC|\bID\b/gi;

let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer;
const flush = async () => {await act(async () => {await jest.advanceTimersByTimeAsync(100);});};
const go = async (name: keyof typeof SCREENS, params?: object) => {await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);}); await flush();};
const press = async (english: string) => {
  const label = translate(english, 'hi');
  const hit = tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function').pop();
  if (!hit) {throw new Error(`Nothing to press: ${english}`);}
  await act(async () => {hit.props.onPress({});});
  await flush();
};
const type = async (english: string, v: string) => {
  const names = [english, translate(english, 'hi')];
  await act(async () => {tree.root.findAll(n => names.includes(n.props.accessibilityLabel) && typeof n.props.onChangeText === 'function').pop()!.props.onChangeText(v);});
  await flush();
};
const flat = (c: unknown): string => (Array.isArray(c) ? c.map(flat).join('') : typeof c === 'string' || typeof c === 'number' ? String(c) : '');
/** Augmont's own texts exist only in English. */
const ENGLISH_ONLY = new Set(Object.values(AUGMONT_PAGES).flatMap(p => p.texts.map(([, words]) => words)));
const leftovers = () => [...new Set(tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => flat(n.props.children)))].filter(x => !ENGLISH_ONLY.has(x) && /[a-z]{2}/i.test(x.replace(KEPT, '')));
const clean = () => expect(leftovers()).toEqual([]);

beforeAll(() => {jest.useFakeTimers();});
beforeEach(async () => {
  server = createBackend();
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  Object.assign(server.answers, {
    'GET /v1/gold': () => [200, {registered: true, kyc_status: 'pending', gold_grams: 2, silver_grams: 15}],
    'GET /v1/gold/rates': () => [200, {block_id: 'B1', valid_till: new Date(Date.now() + 270000).toISOString(), gold: {buy: 7000, buy_with_gst: 7210, sell: 6800, buy_gst: 210}, silver: {buy: 90, buy_with_gst: 92.7, sell: 86, buy_gst: 2.7}}],
    'GET /v1/gold/coins': () => [200, [COIN]],
    'GET /v1/gold/addresses': () => [200, [HOME]],
    'GET /v1/gold/transactions': () => [200, ['SUCCESS', 'PENDING', 'FAILED', 'CANCELLED'].map((status, i) => trade({trade_id: String(i), status, side: i % 2 ? 'sell' : 'buy'}))],
    'GET /v1/gold/coins/orders': () => [200, []],
    'POST /v1/gold/buy': () => [200, trade()],
  });
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  store.dispatch({type: 'auth/applyUser', payload: {name: 'आशा', phone: '9000000777', email: '', kyc: 'min', lang: 'hi'}});
  await act(async () => {
    tree = TestRenderer.create(
      <Provider store={store}><SafeAreaProvider><LanguageContext.Provider value="hi"><NavigationContainer ref={navigationRef}>
        <Stack.Navigator>{(Object.keys(SCREENS) as (keyof typeof SCREENS)[]).map(n => <Stack.Screen key={n} name={n} component={SCREENS[n] as React.ComponentType} options={{headerShown: false}} />)}</Stack.Navigator>
      </NavigationContainer></LanguageContext.Provider></SafeAreaProvider></Provider>,
    );
  });
  await flush();
});
afterEach(() => {act(() => {tree.unmount();});});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

it('keeps the words that Augmont asks for', () => {
  const all = tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => flat(n.props.children)).join(' | ');
  for (const words of ['Digital Gold', '24K 999 Purity', 'Powered by:']) {expect(all).toContain(words);}
});
it('home and opening the account', async () => {
  clean();
  server.answers['GET /v1/gold'] = () => [200, {registered: false}];
  await go('GoldInfo', {page: 'terms'});
  clean();
  await act(async () => {navigationRef.goBack();});
  await flush();
  clean();
  await press('Open gold account');
  await press('Open account');
  clean();
});
it('buying, selling, receipts and history', async () => {
  await go('GoldTrade', {side: 'buy'});
  await type('Amount in rupees', '99999999');
  await press('Continue');
  clean();
  await type('Amount in rupees', '500');
  await press('Continue');
  clean();
  server.answers['POST /v1/gold/buy'] = () => [409, {field: 'block_id'}, 'The price has changed. Check it and try again.'];
  await press('Buy for ₹500');
  await flush();
  await act(async () => {await jest.advanceTimersByTimeAsync(1100);});
  clean();
  await press('Accept new price');
  server.answers['POST /v1/gold/buy'] = () => {throw new Error('offline');};
  await press('Buy for ₹500');
  clean();
  server.answers['POST /v1/gold/buy'] = () => [200, trade()];
  await press('Check again');
  clean();
  await go('GoldTrade', {side: 'sell'});
  for (const g of ['2000', '500', '0']) {await type('Weight in grams', g); await press('Continue'); clean();}
  await type('Weight in grams', '1');
  await press('Continue');
  clean();
  await go('GoldHistory');
  clean();
  for (const status of ['FAILED', 'CANCELLED']) {
    await go('GoldReceipt', {id: '9', trade: {id: '9', side: 'sell', metal: 'silver', grams: 1, amount: 86, rate: 86, status, ts: null}});
    clean();
  }
});
it('coins, checkout, tracking and addresses', async () => {
  await go('CoinOrders');
  clean();
  await go('GoldCoins');
  await press('Add one सिक्का');
  clean();
  await press('Continue');
  await flush();
  clean();
  await press('Continue');
  clean();
  for (const status of ['PENDING', 'DISPATCHED', 'RTO', 'CANCELLED', 'FAILED']) {
    server.answers['GET /v1/gold/coins/orders/21'] = () => [200, order(status)];
    await go('CoinOrder', {id: '21'});
    await flush();
    clean();
    await act(async () => {navigationRef.goBack();});
  }
  await go('GoldAddresses');
  await press('Delete');
  clean();
  await go('GoldAddressForm');
  await type('Name', '1');
  await press('Save address');
  clean();
});
it('messages that are shown for a moment, and refusals of the server', () => {
  const m = messages;
  for (const x of [m.tradeOpen, m.tradeUnknown, m.tradeDone, m.tradeNotDone, m.coinOrderOpen, m.coinOrderUnknown, m.coinOrderDone, m.coinOrderNotDone, m.deliveryName, m.deliveryAddress, m.pickAddress, m.walletBalance,
    'Address saved', 'Your gold account is open', 'Your PAN details were sent', 'Complete KYC with your PAN first', 'Selling is not open yet', 'Coin delivery is not open yet', 'The gold partner is not answering',
    'You have 0.4 g of Digital Gold', 'The price is now ₹86 / g. Nothing has been sold yet.', 'You can save up to 10 addresses. Delete one to add another.']) {
    expect([x, translate(x, 'hi') === x]).toEqual([x, false]);
  }
});
