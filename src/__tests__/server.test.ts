/** The app against a fake backend that answers in the shapes of kamalo-backend's API_SPEC. */
import {makeStore} from '../app/store';
import {confirmMandate, startMandate, toggleMandate} from '../features/auto/thunks';
import {revealOrder, pay} from '../features/orders/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {PAY_METHODS} from '../data/catalog';
import {balance} from '../utils/rules';
import {setFetch, setTokenProvider} from '../services/apiClient';

jest.mock('../services/env', () => ({env: {baseUrl: 'https://api.test.invalid', timeoutMs: 1000}}));

const order = {id: 'TX1', kind: 'offer', title: 'HP Pay', brand: 'hp', amount: 1980, coins: 2000, coins_used: 0, status: 'success', method: 'UPI', revealed: false, at: '2026-12-24T15:56:38.834Z'};
const mandate = {id: 'UM1', purpose: 'Rent', amount: 15000, on: true, status: 'ACTIVE', next_debit: '2027-01-05T00:00:00.000Z', history: []};
const user = {id: 'u1', phone: '9000000002', name: 'Test User', email: '', onboarded: true, lang: 'en', interests: ['Fuel', 'Bills'], prefs: {offers: true, coins: true, payments: true, auto: true},
  kyc: 'full', pan_masked: 'AB••••34F', referral_code: 'AJSKY6V', recent_brands: ['hp'], test_mode: true};
const now = Date.parse('2026-12-24T00:00:00Z');

const seen: {method: string; path: string; body: any}[] = [];
const answers: Record<string, (body: any) => [number, unknown]> = {
  'GET /v1/profile': () => [200, {user, wallet_balance: 1250}],
  'GET /v1/rewards/balance': () => [200, {gold: {earn: 0, silver_achievers: 63}, streak: {count: 5}}],
  'GET /v1/rewards/lots': () => [200, [{id: 'L1', source: 'HP Pay fuel', amount: 7850, left: 7350, earned_at: new Date(now).toISOString(), expires_at: new Date(Date.now() + 86400000 * 20).toISOString()}]],
  'GET /v1/rewards/ledger': () => [200, [{id: 'G1', kind: 'earn', coins: 7850, desc: 'HP Pay fuel', at: new Date(now).toISOString(), lots: []}]],
  'GET /v1/hunt': () => [200, {enabled: true, daily_goal: {completed: 1, total: 5, reward_coins: 3000, steps: [{id: 'signin', title: 'Sign in', done: true}]}}],
  'GET /v1/orders/transactions': () => [200, {items: [order]}],
  'GET /v1/wallet': () => [200, {active: true, balance: 1250, limit: 200000, added_this_month: 2000, people: [{id: 'rohan', name: 'Rohan Mehta'}]}],
  'GET /v1/wallet/passbook': () => [200, [{id: 'W1', kind: 'topup', title: 'Added from UPI', amount: 2000, at: new Date(now).toISOString()}]],
  'GET /v1/upi/mandates': () => [200, {items: [mandate]}],
  'GET /v1/auto/community': () => [200, {invited: 4, active_this_month: 2, community_coins: 120, month: {spending: 900, auto_coins: 300, community_coins: 120, total_coins: 420}}],
  'GET /v1/payments/methods': () => [200, {items: [{id: 'upi', label: 'UPI', enabled: true}, {id: 'wallet', label: 'KAMALO Wallet', enabled: false, note: 'Min KYC required'}]}],
  'GET /v1/lending/products': () => [200, {loans: []}],
  'GET /v1/merchants/me': () => [200, null],
  'GET /v1/notifications': () => [200, {items: [{id: 'N1', cat: 'payments', title: 'Payment successful', body: 'ok', read: false, at: new Date(now).toISOString(), target: {screen: 'orders', ref: 'TX1'}}]}],
  'GET /v1/support/tickets': () => [200, [{id: 'TKT1', category: 'Gift cards', order_id: '', desc: 'It did not arrive', status: 'Open', at: new Date(now).toISOString()}]],
  'POST /v1/payments/intents': () => [201, {intent_id: 'PI1', status: 'PROCESSING', amount: 1980, payable: 1980}],
  'POST /v1/payments/confirm': () => [200, {status: 'SUCCESS', order, coins_credited: 2000}],
  'POST /v1/upi/mandates/intent': () => [201, {...mandate, status: 'AWAITING_APPROVAL', on: false}],
  'POST /v1/upi/mandates/UM1/approve': () => [200, mandate],
  'PUT /v1/upi/mandates/UM1': () => [200, {...mandate, on: false}],
  'POST /v1/orders/TX1/reveal': () => [200, {...order, kind: 'giftcard', revealed: true, has_code: true, code: 'AMA4-R5K6', pin: '935039'}],
};
const backend = async (url: string, init?: RequestInit) => {
  const path = url.replace('https://api.test.invalid', '').split('?')[0];
  const method = init?.method ?? 'GET';
  const body = init?.body ? JSON.parse(init.body as string) : undefined;
  seen.push({method, path, body});
  const handler = answers[`${method} ${path}`];
  const [status, data] = handler ? handler(body) : [404, null];
  return {ok: status < 300, status, json: async () => ({code: status, status: status < 300 ? 'T' : 'F', data, message: status < 300 ? 'OK' : 'Not found'})};
};
const stateWithLogin = () => {
  const store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  return store;
};
beforeEach(() => {seen.length = 0; setFetch(backend);});
afterEach(() => {setFetch(null); setTokenProvider(() => null);});

describe('against the backend', () => {
  it('loads the user, coins, orders, wallet, mandates, inbox and tickets into the store', async () => {
    const store = stateWithLogin();
    await store.dispatch(syncFromServer());
    const s = store.getState();
    expect(s.auth).toMatchObject({userId: 'u1', name: 'Test User', kyc: 'full', referralCode: 'AJSKY6V'});
    expect(balance(s.rewards.ledger)).toBe(7350);
    expect(s.rewards).toMatchObject({streak: 5, community: 63});
    expect(s.hunt.data).toMatchObject({enabled: true, goal: {completed: 1, total: 5, coins: 3000}});
    expect(s.orders.items).toMatchObject([{id: 'TX1', title: 'HP Pay', amount: 1980, status: 'success'}]);
    expect(s.wallet).toMatchObject({bal: 1250, active: true, limit: 200000, addedThisMonth: 2000});
    expect(s.wallet).not.toHaveProperty('people'); // sample names, sent in test mode only
    expect(s.wallet.txns[0]).toMatchObject({title: 'Added from UPI', amt: 2000, kind: 'topup'});
    expect(s.auto.mandates[0]).toMatchObject({id: 'UM1', n: 'Rent', amt: 15000, on: true});
    expect(s.notifications.items[0]).toMatchObject({id: 'N1', cat: 'payments', link: {screen: 'OrderDetails', params: {id: 'TX1'}}});
    expect(s.support.tickets[0]).toMatchObject({id: 'TKT1', cat: 'Gift cards'});
  });
  it('loads the Auto community numbers and the payment methods', async () => {
    const before = PAY_METHODS.map(m => ({...m}));
    try {
      const store = stateWithLogin();
      await store.dispatch(syncFromServer());
      expect(store.getState().auto.community).toEqual({invited: 4, active: 2, coins: 120, month: {spending: 900, autoCoins: 300, communityCoins: 120, total: 420}});
      expect(PAY_METHODS).toEqual([{id: 'upi', label: 'UPI', enabled: true}, {id: 'wallet', label: 'KAMALO Wallet', enabled: false, note: 'Min KYC required'}]);
    } finally {PAY_METHODS.splice(0, PAY_METHODS.length, ...before);}
  });
  it('keeps what is on the device when a call fails', async () => {
    const store = stateWithLogin();
    answers['GET /v1/orders/transactions'] = () => [503, null];
    const before = store.getState().orders.items;
    await store.dispatch(syncFromServer());
    expect(store.getState().orders.items).toBe(before);
    answers['GET /v1/orders/transactions'] = () => [200, {items: [order]}];
  });
  it('pays by what is being bought and takes the order and Coins from the server', async () => {
    const store = stateWithLogin();
    const res = await store.dispatch(pay({request: {kind: 'offer', title: 'HP Pay ₹2,000', brand: 'hp', amount: 1980, coins: 2000, server: {purpose: 'offer', offer: 'hp'}}, method: 'UPI', useCoins: false}));
    expect(pay.fulfilled.match(res) && res.payload).toMatchObject({txId: 'TX1', ok: true, coins: 2000});
    const intent = seen.find(c => c.path === '/v1/payments/intents')!;
    expect(intent.body).toMatchObject({purpose: 'offer', offer: 'hp', method: 'upi', use_coins: false});
    expect(intent.body.amount).toBeUndefined(); // the server works out the price
    expect(seen.find(c => c.path === '/v1/payments/confirm')!.body).toEqual({intent_id: 'PI1'});
  });
  it('shows a payment the bank refused as failed, with its refund', async () => {
    const store = stateWithLogin();
    answers['POST /v1/payments/confirm'] = () => [402, {status: 'FAILED', order: {...order, status: 'refund_pending'}}];
    const res = await store.dispatch(pay({request: {kind: 'offer', title: 'HP', brand: 'hp', amount: 1980, coins: 2000, server: {purpose: 'offer', offer: 'hp'}}, method: 'UPI', useCoins: false}));
    expect(seen.find(c => c.path === '/v1/payments/confirm')!.body).toEqual({intent_id: 'PI1'});
    expect(pay.fulfilled.match(res) && res.payload).toMatchObject({ok: false, txId: 'TX1'});
    expect(store.getState().orders.items.find(t => t.id === 'TX1')!.status).toBe('refund_pending');
    answers['POST /v1/payments/confirm'] = () => [200, {status: 'SUCCESS', order, coins_credited: 2000}];
  });
  it('creates a mandate, approves it, and sends pause to the server', async () => {
    const store = stateWithLogin();
    const draft = await store.dispatch(startMandate({method: 'wallet', biller: 'e1', ref: '2104567890', amount: 15000, max: 18000})).unwrap();
    const res = await store.dispatch(confirmMandate({...draft, name: 'City Power'}));
    expect(confirmMandate.fulfilled.match(res) && res.payload).toMatchObject({id: 'UM1', on: true});
    expect(seen.map(c => `${c.method} ${c.path}`)).toEqual(['POST /v1/upi/mandates/intent', 'POST /v1/upi/mandates/UM1/approve']);
    await store.dispatch(syncFromServer());
    await store.dispatch(toggleMandate('UM1'));
    expect(store.getState().auto.mandates[0].on).toBe(false);
    expect(seen.find(c => c.method === 'PUT' && c.path === '/v1/upi/mandates/UM1')!.body).toEqual({on: false});
  });
  it('gets the gift card code from the server only when it is revealed', async () => {
    const store = stateWithLogin();
    await store.dispatch(syncFromServer());
    expect(store.getState().orders.items[0].code).toBeUndefined();
    await store.dispatch(revealOrder('TX1'));
    expect(store.getState().orders.items[0]).toMatchObject({revealed: true, code: 'AMA4-R5K6', pin: '935039'});
  });
});
