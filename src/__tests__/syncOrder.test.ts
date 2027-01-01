/** After a payment only the parts it can change are asked for, and an older answer never replaces a newer one. */
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {pay} from '../features/orders/thunks';
import {syncAfterPayment, syncFromServer} from '../features/sync/thunks';
import {loadWallet} from '../features/wallet/thunks';
import {setFetch, setTokenProvider} from '../services/apiClient';

const tick = () => new Promise<void>(r => {setTimeout(r, 5);});
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
/** While `holding`, answers are made at once, as the server would, but arrive only when `release` is called. */
let holding = false;
let held: (() => void)[] = [];
const release = async () => {held.splice(0).forEach(r => r()); await tick();};
let bal = 100;

beforeEach(async () => {
  holding = false; held = []; bal = 100;
  server = createBackend();
  server.answers['GET /v1/wallet'] = () => [200, {active: true, balance: bal}];
  setTokenProvider(() => 'a');
  setFetch(async (url, init) => {
    const wait = holding;
    const answer = await server.fetch(url, init);
    if (wait) {await new Promise<void>(r => {held.push(r);});}
    return answer;
  });
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(syncFromServer());
});
afterAll(() => {setFetch(null); setTokenProvider(() => null);});

const buy = () => store.dispatch(pay({request: {kind: 'giftcard', title: 'Amazon', brand: 'amz', amount: 975, coins: 1500, server: {purpose: 'offer', offer: 'amz'}}, method: 'UPI', useCoins: false}));

it('asks for 9 parts after a payment, and for all 18 on a full sync', async () => {
  server.seen.length = 0;
  await buy();
  await tick();
  const reads = server.seen.filter(c => c.method === 'GET').map(c => c.path).sort();
  expect(reads).toEqual(['/v1/hunt', '/v1/launches', '/v1/orders/transactions', '/v1/profile', '/v1/rewards/balance', '/v1/rewards/ledger', '/v1/rewards/lots', '/v1/wallet', '/v1/wallet/passbook']);
  server.seen.length = 0;
  await store.dispatch(syncFromServer());
  expect(server.seen).toHaveLength(18);
});

it('keeps the new balance and order when a sync from before the payment answers last', async () => {
  holding = true;
  const old = store.dispatch(syncFromServer());
  await tick();
  holding = false;
  bal = 40;
  const res = await buy();
  expect(pay.fulfilled.match(res)).toBe(true);
  await tick();
  expect(store.getState().wallet.bal).toBe(40);
  await release();
  await old;
  expect(store.getState().wallet.bal).toBe(40);
  expect(store.getState().orders.items).toHaveLength(1);
});

it('drops answers from before the payment even while the new ones are on their way', async () => {
  holding = true;
  const old = store.dispatch(syncFromServer());
  await tick();
  const first = held.splice(0);
  bal = 40;
  const next = store.dispatch(syncAfterPayment());
  await tick();
  store.dispatch({type: 'wallet/applyServer', payload: {bal: 77, txns: []}});
  first.forEach(r => r());
  await old;
  expect(store.getState().wallet.bal).toBe(77);
  // What a payment cannot change is still taken from the older sync.
  expect(store.getState().auto.mandates).toHaveLength(1);
  await release();
  await next;
  expect(store.getState().wallet.bal).toBe(40);
});

it('takes the older answer when the newer read of the wallet failed', async () => {
  bal = 60;
  holding = true;
  const old = store.dispatch(loadWallet());
  await tick();
  holding = false;
  server.answers['GET /v1/wallet'] = () => [500, {}];
  await store.dispatch(loadWallet());
  await release();
  await old;
  expect(store.getState().wallet.bal).toBe(60);
});
