import {createBackend} from '../../jest/backend';
import {hydrate, makeStore, persisted} from '../app/store';
import {getAddresses, getCoins, getTrades} from '../features/digitalGold/api';
import {amountForGrams, buyError, cutGrams, grams, gramsForAmount, sellError} from '../features/digitalGold/math';
import {checkCoinOrder, checkTrade, loadGoldHome, loadRates, openGoldAccount, placeCoinOrder, resumeDigitalGold, startTrade} from '../features/digitalGold/thunks';
import type {TradeInput} from '../features/digitalGold/types';
import {api, setFetch, setKycHandler, setTokenProvider} from '../services/apiClient';
import {messages} from '../utils/validators';

let backend: ReturnType<typeof createBackend>;
const BUY = 'POST /v1/gold/buy';
const SELL = 'POST /v1/gold/sell';
const ORDER = 'POST /v1/gold/coins/orders';
const buy: TradeInput = {side: 'buy', metal: 'gold', amount: 500, blockId: 'B1'};
const sell: TradeInput = {side: 'sell', metal: 'silver', grams: 2, blockId: 'B1'};
const coins = {addressId: 'A1', items: [{sku: 'S1', quantity: 1}]};
const trade = (o = {}) => ({trade_id: 'GT1', side: 'buy', metal: 'gold', grams: 0.0693, amount: 500, rate: 7000, status: 'SUCCESS', at: '2026-12-30T10:00:00Z', balance: 750, ...o});
const offline = () => {throw new Error('offline');};
const sent = (path: string) => backend.seen.filter(c => c.method === 'POST' && c.path === path).map(c => c.body as any);
const settle = () => new Promise<void>(r => {setTimeout(r, 0);});
const signedIn = () => {
  const store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  return store;
};
const open = (s: ReturnType<typeof makeStore>) => s.getState().digitalGold.openTrade;
const run = async (s: ReturnType<typeof makeStore>, t: TradeInput = buy) => s.dispatch(startTrade(t)).unwrap();

beforeEach(() => {
  backend = createBackend();
  setFetch(backend.fetch);
  backend.answers['GET /v1/gold'] = () => [200, {registered: true, kyc_status: 'approved', gold_grams: 0.0693, silver_grams: 0}];
  backend.answers[BUY] = () => [200, trade()];
});
afterEach(settle);
afterAll(() => {setFetch(null); setKycHandler(null); setTokenProvider(() => null);});

describe('amounts', () => {
  const gold = {buy: 7000, buyWithGst: 7210, buyGst: 210, sell: 6800};
  const silver = {buy: 90, buyWithGst: 92.7, buyGst: 2.7, sell: 86};
  it('gives the figures of the API document', () => {
    expect([gramsForAmount(500, gold), gramsForAmount(1500, silver)]).toEqual([0.0693, 16.1812]);
    expect([amountForGrams(0.02, gold), amountForGrams(2, silver)]).toEqual([136, 172]);
  });
  it('cuts after four decimals and never rounds up', () => {
    expect([0.06939999, 0.0003, 0.0693, 1.00009, 0.00009].map(cutGrams)).toEqual([0.0693, 0.0003, 0.0693, 1, 0]);
    for (let i = 1; i <= 20000; i++) {if (cutGrams(i / 10000) !== i / 10000) {throw new Error(`changed ${i / 10000}`);}}
    expect([0.05, 10, 100, 0, 16.1812].map(grams)).toEqual(['0.05 g', '10 g', '100 g', '0 g', '16.1812 g']);
  });
  it('checks the limits, the balance and the holding', () => {
    expect([buyError(1, 10), buyError(5000000, 9e9)]).toEqual([null, null]);
    expect([buyError(0.5, 10), buyError(NaN, 10), buyError(5000001, 9e9), buyError(11, 10)]).toEqual(['Minimum ₹1', 'Minimum ₹1', 'Maximum ₹50,00,000', messages.walletBalance]);
    expect([sellError(0.0001, 1), sellError(1000, 1000)]).toEqual([null, null]);
    expect([sellError(0, 1), sellError(1000.1, 2000), sellError(2, 1.5)]).toEqual(['Minimum 0.0001 g', 'Maximum 1000 g', 'You have 1.5 g']);
  });
});

describe('reading', () => {
  it('keeps the holding and the price', async () => {
    const end = Date.now() + 200000;
    backend.answers['GET /v1/gold/rates'] = () => [200, {block_id: 'B1', valid_till: new Date(end).toISOString(), gold: {buy: 7000, buy_with_gst: 7210, sell: 6800, buy_gst: 210}, silver: {buy: 90, buy_with_gst: 92.7, sell: 86, buy_gst: 2.7}}];
    const store = signedIn();
    await store.dispatch(loadGoldHome());
    await store.dispatch(loadRates());
    expect(store.getState().digitalGold).toMatchObject({home: {registered: true, gold: 0.0693}, rates: {blockId: 'B1', validTill: end, silver: {buyWithGst: 92.7}}});
    expect(persisted(store.getState()).digitalGold).not.toHaveProperty('rates');
  });
  it('does not accept a price with a part missing', async () => {
    backend.answers['GET /v1/gold/rates'] = () => [200, {block_id: 'B1', valid_till: '2026-12-30T10:12:34.043Z', gold: {buy: 7000}}];
    expect(loadRates.rejected.match(await signedIn().dispatch(loadRates()))).toBe(true);
  });
  it('reads lists with and without {items}', async () => {
    backend.answers['GET /v1/gold/transactions'] = () => [200, {items: [trade()]}];
    backend.answers['GET /v1/gold/coins'] = () => [200, [{sku: 'S1', name: 'Coin', metal: 'silver', grams: 10, purity: '99.9', price: 300, image: null}]];
    backend.answers['GET /v1/gold/addresses'] = () => [200, [{id: 'A1', name: 'Asha', phone: '9', address: 'x', pincode: '411038'}]];
    expect(await getTrades(1)).toEqual([{id: 'GT1', side: 'buy', metal: 'gold', grams: 0.0693, amount: 500, rate: 7000, status: 'SUCCESS', ts: Date.parse('2026-12-30T10:00:00Z')}]);
    expect((await getCoins())[0]).toMatchObject({sku: 'S1', metal: 'silver', price: 300});
    expect((await getAddresses())[0].id).toBe('A1');
  });
  it('treats an account that is already open as open', async () => {
    backend.answers['POST /v1/gold/register'] = () => [409, {}, 'Already open'];
    const store = signedIn();
    expect(openGoldAccount.fulfilled.match(await store.dispatch(openGoldAccount({pincode: '411038'})))).toBe(true);
    expect(sent('/v1/gold/register')).toEqual([{consent: true, pincode: '411038'}]);
    backend.answers['GET /v1/gold'] = () => [200, {registered: false}];
    expect(openGoldAccount.rejected.match(await store.dispatch(openGoldAccount({pincode: '411038'})))).toBe(true);
  });
});

describe('a trade', () => {
  it('buys by rupees and sells by grams', async () => {
    const store = signedIn();
    expect(await run(store)).toMatchObject({status: 'DONE', item: {id: 'GT1', grams: 0.0693}});
    backend.answers[SELL] = () => [200, trade({side: 'sell'})];
    await run(store, {...sell, grams: 2.00009} as TradeInput);
    expect(sent('/v1/gold/buy')[0]).toEqual({request_id: expect.any(String), metal: 'gold', block_id: 'B1', amount: 500});
    expect(sent('/v1/gold/sell')[0]).toEqual({request_id: expect.any(String), metal: 'silver', block_id: 'B1', grams: 2});
    expect(sent('/v1/gold/sell')[0].request_id).not.toBe(sent('/v1/gold/buy')[0].request_id);
    expect(open(store)).toBeUndefined();
    await settle();
    expect(store.getState().wallet.bal).toBe(1250);
    expect(store.getState().digitalGold.home?.gold).toBe(0.0693);
  });
  it('is sent once when the button is tapped twice', async () => {
    const store = signedIn();
    const [a, b] = await Promise.all([run(store), run(store)]);
    expect([a.status, b.status, b.code]).toEqual(['DONE', 'REFUSED', 'TRADE_OPEN']);
    expect(sent('/v1/gold/buy')).toHaveLength(1);
  });
  it('is repeated with the same id and details after a restart, and blocks others until then', async () => {
    const first = signedIn();
    backend.answers[BUY] = offline;
    expect(await run(first)).toMatchObject({status: 'PENDING', message: messages.tradeUnknown});
    const store = signedIn();
    store.dispatch(hydrate(JSON.parse(JSON.stringify({digitalGold: persisted(first.getState()).digitalGold}))));
    expect(await run(store, {...buy, amount: 900} as TradeInput)).toMatchObject({status: 'REFUSED', code: 'TRADE_OPEN'});
    backend.answers[BUY] = () => [200, trade()];
    await store.dispatch(resumeDigitalGold());
    const [one, two, ...rest] = sent('/v1/gold/buy');
    expect(rest).toEqual([]);
    expect(two).toEqual(one);
    expect(open(store)).toBeUndefined();
    expect(store.getState().notifications.toast).toBe(messages.tradeDone);
  });
  it('that is PENDING is asked about by its trade id and never sent again', async () => {
    const store = signedIn();
    backend.answers[BUY] = () => [202, trade({status: 'PENDING'})];
    expect(await run(store)).toMatchObject({status: 'PENDING', item: {id: 'GT1'}});
    expect(await store.dispatch(checkTrade()).unwrap()).toMatchObject({status: 'PENDING'}); // 404 here
    expect(open(store)?.tradeId).toBe('GT1');
    backend.answers['GET /v1/gold/transactions/GT1'] = () => [200, trade({status: 'CANCELLED'})];
    expect(await store.dispatch(checkTrade()).unwrap()).toMatchObject({status: 'FAILED', item: {status: 'CANCELLED'}});
    expect(sent('/v1/gold/buy')).toHaveLength(1);
    expect(open(store)).toBeUndefined();
  });
  it('that failed shows the reason, and the next one is a new request', async () => {
    const store = signedIn();
    backend.answers[BUY] = () => [422, trade({status: 'FAILED'}), 'Augmont refused'];
    expect(await run(store)).toMatchObject({status: 'FAILED', message: 'Augmont refused', item: {id: 'GT1'}});
    await run(store);
    const [a, b] = sent('/v1/gold/buy');
    expect(a.request_id).not.toBe(b.request_id);
  });
  it('knows an expired price, by its field or its code', async () => {
    const store = signedIn();
    for (const data of [{field: 'block_id'}, {code: 'PRICE_CHANGED'}, {field: 'block_id', code: 'ANY_NAME'}]) {
      backend.answers[BUY] = () => [409, data, 'The price has changed. Check it and try again.'];
      expect(await run(store)).toMatchObject({status: 'REFUSED', code: 'PRICE_CHANGED'});
      expect(open(store)).toBeUndefined();
    }
  });
  it('that never arrived is given up when the price has expired', async () => {
    const store = signedIn();
    backend.answers[BUY] = offline;
    await run(store);
    backend.answers[BUY] = () => [409, {field: 'block_id'}, 'The price has changed'];
    await store.dispatch(resumeDigitalGold());
    expect(open(store)).toBeUndefined();
    expect(store.getState().notifications.toast).toBe(messages.tradeNotDone);
  });
  it.each([[500, 'x'], [503, 'The gold partner is not answering'], [429, 'Too many tries'], [503, 'Selling is not open yet']])('stays open after %i', async (status, message) => {
    const store = signedIn();
    backend.answers[BUY] = () => [status, {}, message];
    expect((await run(store)).status).toBe('PENDING');
    expect(open(store)).toBeDefined();
  });
  it('is refused, not left open, while selling is switched off', async () => {
    const store = signedIn();
    backend.answers[SELL] = () => [503, {code: 'SELL_CLOSED'}, 'x'];
    expect(await run(store, sell)).toMatchObject({status: 'REFUSED', code: 'SELL_CLOSED'});
    expect(open(store)).toBeUndefined();
    // A repeat would have returned the first sale, so there is none.
    backend.answers[SELL] = offline;
    await run(store, sell);
    backend.answers[SELL] = () => [503, {code: 'SELL_CLOSED'}, 'x'];
    expect((await store.dispatch(checkTrade()).unwrap())?.status).toBe('REFUSED');
    expect(open(store)).toBeUndefined();
  });
  it('opens KYC when the PAN is missing, but reading does not', async () => {
    const onKyc = jest.fn();
    setKycHandler(onKyc);
    const store = signedIn();
    backend.answers[BUY] = () => [403, {}, 'Complete KYC with your PAN first'];
    expect(await run(store)).toMatchObject({status: 'REFUSED', code: 'KYC_NEEDED'});
    expect(onKyc).toHaveBeenCalledTimes(1);
    backend.answers['GET /v1/gold'] = () => [403, {}, 'no'];
    await store.dispatch(loadGoldHome());
    expect(onKyc).toHaveBeenCalledTimes(1);
  });
  it('leaves nothing behind when the user logs out before the answer', async () => {
    const store = signedIn();
    const running = run(store);
    store.dispatch({type: 'auth/logout'});
    await running;
    await settle();
    expect(store.getState().digitalGold).toEqual({});
  });
});

describe('a coin order', () => {
  const placed = {order_id: 'GC1', status: 'PLACED', items: [{sku: 'S1', name: 'Coin', metal: 'gold', grams: 0.5, price: 300, quantity: 1}], gold_grams: 0.5, silver_grams: 0, charges: 300, address: null, courier: null, tracking_number: null};
  it('is placed with the address and coins', async () => {
    backend.answers[ORDER] = () => [201, placed];
    const store = signedIn();
    expect(await store.dispatch(placeCoinOrder(coins)).unwrap()).toMatchObject({status: 'DONE', item: {id: 'GC1', gold: 0.5, charges: 300}});
    expect(sent('/v1/gold/coins/orders')).toEqual([{request_id: expect.any(String), address_id: 'A1', items: coins.items}]);
    expect(store.getState().digitalGold.openOrder).toBeUndefined();
  });
  it('that may not have arrived is sent again only when the user asks', async () => {
    backend.answers[ORDER] = offline;
    const store = signedIn();
    expect((await store.dispatch(placeCoinOrder(coins)).unwrap()).status).toBe('PENDING');
    await store.dispatch(resumeDigitalGold());
    expect(sent('/v1/gold/coins/orders')).toHaveLength(1);
    backend.answers[ORDER] = () => [201, placed];
    expect((await store.dispatch(checkCoinOrder()).unwrap())?.status).toBe('DONE');
    const [a, b] = sent('/v1/gold/coins/orders');
    expect(b).toEqual(a);
  });
  it.each([422, 503])('that was not completed (%i) is over, and the next one has a new id', async status => {
    backend.answers[ORDER] = () => [status, {code: 'NOT_COMPLETED'}, 'Not completed'];
    const store = signedIn();
    expect(await store.dispatch(placeCoinOrder(coins)).unwrap()).toMatchObject({status: 'REFUSED', code: 'NOT_COMPLETED', message: 'Not completed'});
    backend.answers[ORDER] = () => [201, placed];
    await store.dispatch(placeCoinOrder(coins));
    const [a, b] = sent('/v1/gold/coins/orders');
    expect(a.request_id).not.toBe(b.request_id);
  });
  it('that was cancelled in the meantime still answers 201', async () => {
    backend.answers[ORDER] = offline;
    const store = signedIn();
    await store.dispatch(placeCoinOrder(coins));
    backend.answers[ORDER] = () => [201, {...placed, status: 'CANCELLED'}];
    expect(await store.dispatch(checkCoinOrder()).unwrap()).toMatchObject({status: 'FAILED', item: {status: 'CANCELLED'}});
  });
  it('that is PENDING is followed up by its order id', async () => {
    backend.answers[ORDER] = () => [202, {...placed, status: 'PENDING'}];
    const store = signedIn();
    await store.dispatch(placeCoinOrder(coins));
    backend.answers['GET /v1/gold/coins/orders/GC1'] = () => [200, {...placed, status: 'PACKED'}];
    await store.dispatch(resumeDigitalGold());
    expect(sent('/v1/gold/coins/orders')).toHaveLength(1);
    expect(store.getState().digitalGold.openOrder).toBeUndefined();
  });
});

it('gives a slow call more time than an ordinary one', async () => {
  jest.useFakeTimers();
  try {
    setFetch((_, init) => new Promise((_r, reject) => {init!.signal!.addEventListener('abort', () => reject(Object.assign(new Error('x'), {name: 'AbortError'})));}));
    const ended: string[] = [];
    api.post('/v1/x').catch(() => ended.push('ordinary'));
    api.post('/v1/x', {}, 30000).catch(() => ended.push('slow'));
    await jest.advanceTimersByTimeAsync(10001);
    expect(ended).toEqual(['ordinary']);
    await jest.advanceTimersByTimeAsync(20000);
    expect(ended).toEqual(['ordinary', 'slow']);
  } finally {jest.useRealTimers();}
});
