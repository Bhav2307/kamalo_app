/** Referral Coins, registering a shop, its KYC, and paying a shop by search or by its code. */
import React from 'react';
import {PermissionsAndroid, Platform} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {QrCode} from '../components/atoms';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {loadHome} from '../features/home/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {findVendors, isKamaloQr} from '../features/vendor/api';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import * as clipboard from '../utils/clipboard';
import {isCommission} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const QR = 'https://kamalo.test/q/AbCdEfGhIjKlMnOpQrSt-_';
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
const type = async (label: string, value: string) => {
  await act(async () => {tree!.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function').pop()!.props.onChangeText(value);});
  await flush();
};
const go = async (name: string, params?: object) => {await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);}); await flush(); };
const mount = async () => {
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await flush();
};
const sent = (path: string, method = 'POST') => server.seen.filter(c => c.path === path && c.method === method).map(c => c.body);
const route = () => navigationRef.getCurrentRoute();
const mine = (o: object = {}) => ({id: 'VN1', name: 'Ganesh Kirana', category: 'Grocery', city: 'Indore', state: 'MP', description: '', discount_pct: 10, delivery: false, balance: 0,
  kyc: 'not_started', kyc_note: '', status: 'active', settlements: [], withdrawals: [], ...o});
const scan = async (code: string) => {
  await go('Scanner');
  await act(async () => {await tree!.root.findAll(n => typeof n.props.onReadCode === 'function').pop()!.props.onReadCode({nativeEvent: {codeStringValue: code}});});
  await flush();
};

beforeEach(async () => {
  jest.useFakeTimers();
  if (Platform.OS === 'android') {jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');}
  server = createBackend();
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(loadHome());
  await store.dispatch(syncFromServer());
});
afterEach(() => {if (tree) {act(() => tree!.unmount()); tree = null;} setFetch(null); setTokenProvider(() => null); jest.useRealTimers(); jest.restoreAllMocks();});

describe('referral', () => {
  it('reads the new Coins when the sheet opens, and marks them in the history', async () => {
    await mount();
    server.answers['GET /v1/rewards/ledger'] = () => [200, [
      {id: 'G1', kind: 'bonus', coins: 500, desc: 'Community bonus · level 1', at: '2027-01-01T00:00:00Z', source: 'community'},
      {id: 'G2', kind: 'earn', coins: 20, desc: 'HP Pay', at: '2027-01-01T00:00:00Z', source: 'payment'}]];
    server.answers['GET /v1/auto/community'] = () => [200, {invited: 7, active_this_month: 1, community_coins: 500, month: {}}];
    await go('ReferSheet');
    expect(store.getState().auto.community!.invited).toBe(7);
    await press('See my Coin history');
    expect(route()!.name).toBe('Ledger');
    expect(text()).toContain('Bonus · Referral · ');
    expect(text()).toContain('Earned · ');
    expect(text()).not.toContain('Earned · Referral');
  });
  it('copies the link of the server in Fincado', async () => {
    const copy = jest.spyOn(clipboard, 'copy').mockImplementation(() => {});
    await mount(); await go('Tabs', {screen: 'Fincado'}); await flush(1000);
    await press('Copy link');
    expect(copy).toHaveBeenCalledWith('https://kamalo.test/j/ABC');
  });
});

describe('my shop', () => {
  it('checks the form, registers with the referral code, then asks for KYC', async () => {
    let shop: object | null = null;
    server.answers['GET /v1/vendors/me'] = () => (shop ? [200, shop] : [404, {}, 'Your shop not found']);
    server.answers['POST /v1/vendors'] = () => {shop = mine(); return [201, {}];};
    server.answers['POST /v1/vendors/me/kyc'] = () => {shop = mine({kyc: 'submitted'}); return [200, {kyc: 'submitted'}];};
    await mount(); await go('MyShop');
    await type('Commission (%)', '2'); await press('Register my shop');
    ['Enter your business name', 'Enter your city', 'Enter a commission from 3 to 100'].forEach(x => expect(text()).toContain(x));
    expect(sent('/v1/vendors')).toHaveLength(0);
    await type('Business name', 'Ganesh Kirana'); await type('City', ' indore'); await type('Commission (%)', '10');
    await type('Referral code (optional)', 'https://kamalo.test/j/abc1234');
    await press('Register my shop');
    expect(sent('/v1/vendors')).toEqual([{name: 'Ganesh Kirana', owner_name: 'Test User', category: 'Grocery', city: 'Indore', discount_pct: 10, referral_code: 'ABC1234'}]);
    expect(text()).toContain('Verify your shop');
    await type('PAN', 'abcde1234f'); await press('Send for approval');
    expect(text()).toContain('Enter the last 4 digits');
    await type('Last 4 digits of Aadhaar', '1234'); await press('Send for approval');
    expect(sent('/v1/vendors/me/kyc')).toEqual([{pan: 'ABCDE1234F', aadhaar_last4: '1234'}]);
    expect(text()).toContain('Waiting for approval');
    expect(JSON.stringify(store.getState())).not.toContain('ABCDE1234F');
  });
  it('shows what the server refuses, and the shop that already exists', async () => {
    server.answers['GET /v1/vendors/me'] = () => [404, {}];
    server.answers['POST /v1/vendors'] = () => [422, {}, 'Unknown referral code'];
    await mount(); await go('MyShop');
    await type('Business name', 'A'); await type('City', 'B'); await type('Commission (%)', '10'); await press('Register my shop');
    expect(text()).toContain('Unknown referral code');
    server.answers['POST /v1/vendors'] = () => [409, {}, 'You already have a shop'];
    server.answers['GET /v1/vendors/me'] = () => [200, mine({kyc: 'verified'})];
    await press('Register my shop');
    expect(text()).toContain('Your shop can take payments');
  });
  it('shows why KYC was rejected and takes it again', async () => {
    server.answers['GET /v1/vendors/me'] = () => [200, mine({kyc: 'rejected', kyc_note: 'PAN name does not match'})];
    await mount(); await go('MyShop');
    expect(text()).toContain('PAN name does not match');
    expect(text()).toContain('Send for approval');
  });
  it('does not show the form when the shop could not be read', async () => {
    server.answers['GET /v1/vendors/me'] = () => [500, {}, 'Down'];
    await mount(); await go('MyShop');
    expect(text()).toContain("Couldn't load your shop");
    expect(text()).not.toContain('Register my shop');
  });
  it('lists settlements', async () => {
    server.answers['GET /v1/vendors/me'] = () => [200, mine({kyc: 'verified', settlements: [{id: 'S1', gross: 1000, commission_pct: 10, commission: 100, gst: 15, net: 900, status: 'paid', utr: 'U', at: '2027-01-01T00:00:00Z'}]})];
    await mount(); await go('MyShop');
    expect(text()).toContain('₹900');
    expect(text()).toContain('Commission with GST');
  });
  it('shows the GST apart on a server with the old rules', async () => {
    server.answers['GET /v1/vendors/me'] = () => [200, mine({kyc: 'verified', settlements: [{id: 'S1', gross: 1000, commission: 100, gst: 18, net: 882, status: 'paid', at: '2027-01-01T00:00:00Z'}]})];
    await mount(); await go('MyShop');
    expect(text()).toContain('-₹18');
    expect(text()).not.toContain('Commission with GST');
  });
  it('shows the QR only once KYC is approved', async () => {
    server.answers['GET /v1/vendors/me'] = () => [200, mine({kyc: 'submitted'})];
    server.answers['GET /v1/qr/me'] = () => [200, {type: 'vendor', payee_id: 'VN1', name: 'G', qr: QR, amount: null, expires_at: null, active: true}];
    await mount(); await go('MyShop');
    expect(sent('/v1/qr/me', 'GET')).toHaveLength(0);
    server.answers['GET /v1/vendors/me'] = () => [200, mine({kyc: 'verified'})];
    await press('Check again');
    expect(tree!.root.findAllByType(QrCode).map(n => n.props.text)).toEqual([QR]);
  });
  it('withdraws, and shows the amount after TDS', async () => {
    let shop = mine({kyc: 'verified', balance: 1000});
    server.answers['GET /v1/vendors/me'] = () => [200, shop];
    server.answers['POST /v1/vendors/me/withdrawals'] = () => [422, {}, 'Amount must be from 500 to 1,00,00,000'];
    await mount(); await go('MyShop');
    await press('Withdraw');
    expect(sent('/v1/vendors/me/withdrawals')).toHaveLength(0);
    await type('Amount to withdraw', '100'); await press('Withdraw ₹100');
    expect(text()).toContain('Amount must be from 500');
    server.answers['POST /v1/vendors/me/withdrawals'] = b => {
      shop = mine({kyc: 'verified', balance: 400, withdrawals: [{id: 'WD1', amount: b.amount, tds: 0.6, status: 'requested', utr: null, reason: null, at: '2027-01-01T00:00:00Z'},
        {id: 'WD0', amount: 700, tds: 0.7, status: 'rejected', reason: 'Name does not match', at: '2026-12-31T00:00:00Z'}]});
      return [200, {id: 'WD1', amount: b.amount, tds: 0.6, status: 'requested'}];
    };
    await type('Amount to withdraw', '600'); await press('Withdraw ₹600');
    expect(sent('/v1/vendors/me/withdrawals').pop()).toEqual({amount: 600});
    ['₹400', '₹599.40', 'Requested', 'Rejected', 'Name does not match', 'went back to your balance'].forEach(x => expect(text()).toContain(x));
  });
  it('does not call a withdrawal failed when the answer was lost', async () => {
    let balance = 600;
    server.answers['GET /v1/vendors/me'] = () => [200, mine({kyc: 'verified', balance})];
    server.answers['POST /v1/vendors/me/withdrawals'] = () => {balance = 0; return [502, {}, 'Bad gateway'];};
    await mount(); await go('MyShop');
    await type('Amount to withdraw', '600'); await press('Withdraw ₹600');
    expect(text()).toContain('We could not confirm this withdrawal');
    expect(text()).not.toContain('Bad gateway');
  });
  it('knows the limits of the commission', () => {
    expect(['2.99', '3', '12.5', '100', '100.01', '', '1.2.3'].map(isCommission)).toEqual([false, true, true, true, false, false, false]);
  });
});

describe('paying a shop', () => {
  const quote = {bill: 1000, instant_discount: 50, amount: 950, platform_fee: 0, fee_gst: 0, total: 950, coins_to_earn: 300, methods: [{id: 'wallet', label: 'KAMALO Wallet'}], wallet: {active: true, balance: 960}};
  it('tells its own codes from other links', () => {
    expect([QR, `${QR}?a=1`, 'https://kamalo.test/q/short', 'upi://pay?pa=a@b', `see ${QR}`].map(isKamaloQr)).toEqual([true, true, false, false, false]);
  });
  it('pays a scanned shop, with the discount, from a wallet that covers only the lower price', async () => {
    server.answers['POST /v1/qr/resolve'] = () => [200, {type: 'vendor', payee_id: 'VN1', name: 'Ganesh Kirana', masked_phone: '+91 ••••• 00001', active: true, amount: null}];
    server.answers['POST /v1/payments/quote'] = () => [200, quote];
    server.answers['POST /v1/payments/intents'] = () => [201, {intent_id: 'PI1', amount: 950, payable: 950, total: 950}];
    server.answers['GET /v1/wallet'] = () => [200, {active: true, balance: 960, people: []}];
    server.answers['POST /v1/payments/confirm'] = () => [200, {status: 'SUCCESS', order: server.order({kind: 'vendor', amount: 950, coins: 300, method: 'Wallet'}), coins_credited: 300}];
    await store.dispatch(syncFromServer());
    await mount(); await scan(QR);
    expect(sent('/v1/qr/resolve')).toEqual([{qr: QR}]);
    expect(sent('/v1/upi/qr/resolve')).toHaveLength(0);
    await type('Amount', '1000'); await press('PAY ₹1,000');
    expect(sent('/v1/payments/quote')).toEqual([{purpose: 'vendor_qr', payee_id: 'VN1', amount: 1000}]);
    ['₹1,000', 'Instant discount', '-₹50', '₹950', 'You will earn 300 Coins'].forEach(x => expect(text()).toContain(x));
    await press('PAY ₹950');
    expect(sent('/v1/payments/intents')[0]).toMatchObject({purpose: 'vendor_qr', payee_id: 'VN1', amount: 1000, method: 'wallet'});
    expect(text()).toContain('You earned 300 Coins');
  });
  it('explains a code that cannot be paid', async () => {
    server.answers['POST /v1/qr/resolve'] = () => [200, {type: 'vendor', payee_id: 'VN1', name: 'G', active: false}];
    await mount(); await scan(QR);
    expect(route()!.name).toBe('QrResult');
    expect(text()).toContain('not taking payments');
    expect(text()).not.toContain('Open link');
  });
  it('still sends other codes to the UPI reader', async () => {
    await mount(); await scan('upi://pay?pa=shop@bank&pn=Shop');
    expect(sent('/v1/qr/resolve')).toHaveLength(0);
    expect(route()!.name).toBe('UpiPay');
  });
  it('finds a shop and pays it by its ID', async () => {
    server.answers['GET /v1/vendors'] = () => [200, [mine()]];
    server.answers['GET /v1/vendors/VN1'] = () => [200, mine({description: 'Fresh food'})];
    server.answers['POST /v1/payments/quote'] = () => [200, quote];
    await mount(); await go('Vendors'); await press('Ganesh Kirana');
    expect(text()).toContain('Fresh food');
    await type('Amount', '1000'); await press('PAY ₹1,000');
    expect(sent('/v1/payments/quote')).toEqual([{purpose: 'vendor', vendor: 'VN1', amount: 1000}]);
  });
  it('sends only the filters that are set', async () => {
    const urls: string[] = [];
    setFetch((url, init) => {urls.push(url.replace(/^https?:\/\/[^/]+/, '')); return server.fetch(url, init);});
    server.answers['GET /v1/vendors'] = () => [200, {items: []}];
    await findVendors('new  DELHI', 'Grocery'); await findVendors('', '');
    expect(urls).toEqual(['/v1/vendors?city=New%20Delhi&category=Grocery', '/v1/vendors?category=Grocery', '/v1/vendors']);
  });
  it('finds a city that was saved with other capitals, each shop once', async () => {
    server.answers['GET /v1/vendors'] = () => [200, [mine({id: 'A', city: 'INDORE'}), mine({id: 'B', city: 'Indore'}), mine({id: 'C', city: 'Pune'})]];
    // The stand-in ignores the query, so the exact search answers with nothing here.
    setFetch((url, init) => (url.includes('city=') ? Promise.resolve({ok: true, status: 200, json: async () => []}) : server.fetch(url, init)));
    expect((await findVendors('indore', '')).map(v => v.id)).toEqual(['A', 'B']);
  });
  it('can filter by a category that only the shops have', async () => {
    const urls: string[] = [];
    setFetch((url, init) => {urls.push(url); return server.fetch(url, init);});
    server.answers['GET /v1/vendors'] = () => [200, [mine({category: 'Kirana'})]];
    await mount(); await go('Vendors');
    await act(async () => {tree!.root.findAll(n => n.props.label === 'Kirana' && typeof n.props.onPress === 'function').pop()!.props.onPress();}); await flush();
    expect(urls.pop()).toMatch(/\/v1\/vendors\?category=Kirana$/);
  });
  it('does not offer to pay the own shop', async () => {
    server.answers['GET /v1/vendors'] = () => [200, [mine()]];
    server.answers['GET /v1/vendors/me'] = () => [200, mine()];
    await mount(); await go('Vendors');
    expect(text()).toContain('Your shop · Grocery');
    await expect(press('Ganesh Kirana')).rejects.toThrow('Nothing to press');
  });
});
