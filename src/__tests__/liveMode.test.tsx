/** Nothing made up may reach the user, and no screen may crash while there is no data. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {makeStore} from '../app/store';
import {BOOSTERS, FAQ, HERO, MERCHANTS, OFFERS, PLANS, PRODUCTS, voucherValues} from '../data/catalog';
import {applyCatalog} from '../features/home/catalog';
import {redeem} from '../features/rewards/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {toSegment} from '../features/sync/mappers';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {balance} from '../utils/rules';

jest.mock('../services/env', () => ({env: {baseUrl: 'https://api.test.invalid', apiRoot: '/v1', timeoutMs: 1000}}));
jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const user = {id: 'u1', phone: '9000000002', name: 'Test User', email: '', onboarded: true, lang: 'en', interests: [], prefs: {offers: true, coins: true, payments: true, auto: true},
  kyc: 'full', pan_masked: '', referral_code: 'ABC', recent_brands: ['swg'], test_mode: false, segment: 'near'};
const voucher = {id: 'OV1', kind: 'giftcard', title: 'Amazon Voucher ₹100', brand: 'amz', amount: 0, coins: 0, coins_used: 10000, status: 'success', method: 'Coins', revealed: false, has_code: true, at: new Date().toISOString()};
let orders: unknown[] = [];
let redeemReply: object = {voucher_id: 'V1', order: voucher};
const answers: Record<string, () => unknown> = {
  'GET /v1/profile': () => ({user, wallet_balance: 0}),
  'GET /v1/rewards/lots': () => [{id: 'L1', source: 'HP Pay', amount: 20000, left: 20000, earned_at: new Date().toISOString(), expires_at: new Date(Date.now() + 86400000 * 60).toISOString()}],
  'GET /v1/rewards/ledger': () => [],
  'GET /v1/rewards/breakdown': () => ({total: 100, items: [{key: 'food', label: 'Food', coins: 100, percent: 100}]}),
  'GET /v1/rewards/journey': () => ({milestones: [{id: 'silver', title: 'Silver', status: 'in_progress'}], rollover: null, gold: {achievers_target: 250}}),
  'GET /v1/orders/transactions': () => ({items: orders}),
  'GET /v1/wallet': () => ({active: true, balance: 0, people: []}),
  'GET /v1/catalog/giftcards': () => ({items: [{id: 'amazon', offer_id: 'amz', denominations: [100]}]}),
  'POST /v1/rewards/redeem': () => {orders = [voucher]; return redeemReply;},
};
const backend = (up: boolean) => async (url: string, init?: RequestInit) => {
  const hit = up ? answers[`${init?.method ?? 'GET'} ${url.replace('https://api.test.invalid', '').split('?')[0]}`] : undefined;
  return {ok: !!hit, status: hit ? 200 : 404, json: async () => (hit ? {code: 200, status: 'T', data: hit()} : {code: 404, status: 'F', data: {}, message: 'Not found'})};
};
const signedIn = () => {
  const store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  return store;
};
const textOf = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const mount = async (store: ReturnType<typeof makeStore>) => {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  return tree;
};
const go = async (name: string, params?: object) => {
  await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params); await jest.advanceTimersByTimeAsync(50);});
};

beforeAll(() => {jest.useFakeTimers();});
beforeEach(() => {orders = []; redeemReply = {voucher_id: 'V1', order: voucher}; setFetch(backend(true));});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

describe('only server data', () => {
  it('starts a user with nothing ', () => {
    const s = makeStore().getState();
    expect(balance(s.rewards.ledger)).toBe(0);
    expect([s.orders.items, s.wallet.txns, s.auto.mandates, s.notifications.items, s.rewards.recent]).toEqual([[], [], [], [], []]);
    expect(s.wallet.bal).toBe(0);
    expect([OFFERS, BOOSTERS, PRODUCTS, MERCHANTS, HERO, PLANS, FAQ].every(l => l.length === 0)).toBe(true);
  });

  it('opens every screen with no data at all', async () => {
    setFetch(backend(false));
    const tree = await mount(signedIn());
    const routes: [string, object?][] = [
      ['Tabs', {screen: 'Home'}], ['Tabs', {screen: 'Shop'}], ['Tabs', {screen: 'Auto'}], ['Tabs', {screen: 'Fincado'}], ['Profile'], ['PersonalDetails'], ['Language'], ['NotificationSettings'],
      ['Notifications'], ['Ledger'], ['CoinTransfers'], ['HowCoins'], ['Vouchers'], ['Orders'], ['Transactions'], ['OrderDetails', {id: 'x'}], ['RefundStatus', {id: 'x'}], ['Help'], ['Chat'], ['TicketForm'], ['Tickets'],
      ['Kyc'], ['Wallet'], ['Card'], ['CardRegister'], ['CardLoads'], ['CardTransactions'], ['Money'], ['Loan'], ['LoanOffer', {id: 'x'}], ['MyLoans'], ['LoanDetails', {id: 'x'}], ['RaiseFunds'], ['Business'], ['Bills'], ['BillPay', {category: 'Electricity'}], ['AutoSetup', {purpose: 'Electricity', amount: 100, biller: {code: 'e1', name: 'City Power'}, ref: '2104567890'}], ['AutoApprove', {purpose: 'Electricity', amount: 100, biller: {code: 'e1', name: 'City Power'}, ref: '2104567890', draft: {id: 'x', method: 'wallet', amount: 100, max: 100}}], ['AutoWaiting', {id: 'x', name: 'City Power'}],
      ['MandateDetails', {id: 'x'}], ['Scanner'], ['ManualUpi'], ['UpiPay', {pa: 'a@upi', pn: 'A'}], ['OfferSheet', {id: 'amz'}], ['ProductSheet', {name: 'x'}],
      ['MerchantSheet', {name: 'x'}], ['RedeemSheet'], ['VoucherSheet', {brand: 'amz'}], ['AddMoney'], ['SendMoney'], ['CardLoad'], ['CardPin'], ['CardBlock'], ['SendCoins'], ['AutoAdd'], ['ReferSheet'],
    ];
    for (const [name, params] of routes) {await go(name, params);}
    expect(navigationRef.getCurrentRoute()?.name).toBe('ReferSheet');
    act(() => {tree.unmount();});
  });

  it('shows the coin split, journey and community from the server on Fincado', async () => {
    const store = signedIn();
    await store.dispatch(syncFromServer());
    expect(store.getState().rewards).toMatchObject({preset: 'near', recent: ['swg'], breakdown: [{label: 'Food', percent: 100}], journey: {goldTarget: 250, rollover: null}});
    const tree = await mount(store);
    await go('Tabs', {screen: 'Fincado'});
    const text = textOf(tree);
    expect(text).toContain('Food');
    expect(text).toContain('/ 250');
    ['59%', '15,000', 'Rollover'].forEach(x => expect(text).not.toContain(x));
    act(() => {tree.unmount();});
  });

  it('redeems a voucher without making up a code, also when the reply has no order', async () => {
    for (const reply of [{voucher_id: 'V1', order: voucher}, {voucher_id: 'V1'}]) {
      orders = []; redeemReply = reply;
      const store = signedIn();
      await store.dispatch(syncFromServer());
      const res = await store.dispatch(redeem({brand: 'amz', value: 100}));
      expect(res.payload).toBe('OV1');
      expect(store.getState().orders.items).toHaveLength(1);
      expect(store.getState().orders.items[0].code).toBeUndefined();
    }
  });

  it('forgets the user on logout', async () => {
    const store = signedIn();
    await store.dispatch(syncFromServer());
    store.dispatch({type: 'auth/logout'});
    expect(balance(store.getState().rewards.ledger)).toBe(0);
    expect(store.getState().auth).toMatchObject({name: '', token: null});
  });

  it('replaces banners and vouchers with the server list, and takes an empty list as empty', () => {
    applyCatalog({
      offers: [{id: 'new1', brand: 'New Brand', category: 'Food', spend: 100, save: 5, coins: 50, giftcard: true, sponsored: false, letter: 'N', cta: 'GO', valid_till: '2027-01-01'}],
      banners: [{id: 'b2', kicker: 'k', title: 'Second'}, {id: 'b1', kicker: 'k', title: 'First', action: 'tab:Shop'}],
      giftcards: [{id: 'g', offer_id: 'new1', denominations: [300, 700]}],
    });
    expect(HERO.map(h => h.h)).toEqual(['Second', 'First']);
    expect(OFFERS).toMatchObject([{id: 'new1', validTill: '2027-01-01'}]);
    expect(voucherValues('new1')).toEqual([300, 700]);
    applyCatalog({offers: [], banners: []});
    expect([OFFERS.length, HERO.length]).toEqual([0, 0]);
  });

  it('works the Home segment out until the server sends one', () => {
    const u = {coins: 0, silver: 30000, soonCoins: 0, paid: true};
    expect(toSegment(undefined, {...u, paid: false})).toBe('new');
    expect(toSegment(undefined, {...u, soonCoins: 5})).toBe('expiring');
    expect(toSegment(undefined, {...u, coins: 26000})).toBe('near');
    expect(toSegment('silver', u)).toBe('silver');
  });
});
