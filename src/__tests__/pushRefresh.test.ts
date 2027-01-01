/** What is loaded again when a push arrives while the app is open. */
import {onMessage} from '@react-native-firebase/messaging';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {pay} from '../features/orders/thunks';
import {refreshAfterPush} from '../features/sync/onPush';
import {syncFromServer} from '../features/sync/thunks';
import {sendMoney} from '../features/wallet/thunks';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {startPush} from '../services/push';

const INBOX = '/v1/notifications';
let now = 1_800_000_000_000;
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
const settle = () => new Promise<void>(r => {setTimeout(r, 10);});
const push = async (data: Record<string, string> | undefined) => {
  server.seen.length = 0;
  store.dispatch(refreshAfterPush(data));
  await settle();
  return server.seen.map(c => c.path);
};
const send = async () => {await store.dispatch(sendMoney({to: '9000000001', amount: 10, requestId: 'r'})); await settle();};

beforeEach(async () => {
  now += 3_600_000; // the payment of the test before is long past
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  server = createBackend();
  server.answers['POST /v1/wallet/send'] = () => [200, {}];
  server.answers[`GET ${INBOX}`] = () => [200, {items: [{id: 'N1', cat: 'payments', title: 'Paid', body: 'b', read: false, at: '2026-01-01T00:00:00Z'}]}];
  setTokenProvider(() => 'a');
  setFetch(server.fetch);
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
});
afterEach(() => {jest.restoreAllMocks(); setFetch(null); setTokenProvider(() => null);});

it('loads only the inbox for the push that follows a payment on this phone', async () => {
  await send();
  const pushes: Record<string, string>[] = [{screen: 'OrderDetails', params: '{"id":"TX1"}'}, {screen: 'Wallet'}, {cat: 'payments'}];
  for (const data of pushes) {expect(await push(data)).toEqual([INBOX]);}
  expect(store.getState().notifications.items).toMatchObject([{id: 'N1', title: 'Paid'}]);
});
it('does the same after a checkout', async () => {
  await store.dispatch(syncFromServer());
  await store.dispatch(pay({request: {kind: 'giftcard', title: 'Amazon', brand: 'amz', amount: 975, coins: 1500, server: {purpose: 'offer', offer: 'amz'}}, method: 'UPI', useCoins: false}));
  await settle();
  expect(await push({screen: 'OrderDetails'})).toEqual([INBOX]);
});
it('also loads the balance for money that this phone did not send', async () => {
  const paths = await push({screen: 'Wallet'});
  expect(paths).toHaveLength(10);
  expect(paths).toEqual(expect.arrayContaining([INBOX, '/v1/wallet', '/v1/orders/transactions']));
  // A push does not count as a payment of this phone, so the next one is followed up too.
  expect(await push({screen: 'Wallet'})).toHaveLength(10);
});
it('loads the balance again when the payment is long past, or its data did not load', async () => {
  await send();
  now += 31_000;
  expect(await push({screen: 'Orders'})).toHaveLength(10);
  server.answers['GET /v1/wallet'] = () => [500, {}];
  await send();
  expect(await push({screen: 'Orders'})).toHaveLength(10);
});
it('loads the balance for the push that confirms a payment without a clear answer', async () => {
  server.answers['POST /v1/payments/confirm'] = () => [500, {}];
  const res = await store.dispatch(pay({request: {kind: 'giftcard', title: 'Amazon', brand: 'amz', amount: 975, coins: 1500, server: {purpose: 'offer', offer: 'amz'}}, method: 'UPI', useCoins: false}));
  expect(pay.rejected.match(res)).toBe(true);
  await settle();
  expect(await push({screen: 'OrderDetails'})).toHaveLength(10);
});
it('loads everything for any other push', async () => {
  await send();
  expect(await push({screen: 'Kyc'})).toHaveLength(18);
  expect(await push(undefined)).toHaveLength(18);
});
it('hands the data of the push over', async () => {
  const got = jest.fn();
  await startPush(got);
  const listener = (onMessage as jest.Mock).mock.calls.pop()[1];
  await listener({data: {screen: 'Wallet'}});
  expect(got).toHaveBeenCalledWith({screen: 'Wallet'});
});
