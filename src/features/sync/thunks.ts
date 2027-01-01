import {createAsyncThunk, Dispatch} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {authActions} from '../auth/slice';
import {autoActions} from '../auto/slice';
import {businessActions} from '../business/slice';
import {getHunt} from '../hunt/api';
import {huntActions} from '../hunt/slice';
import {getLaunches} from '../launch/api';
import {launchActions} from '../launch/slice';
import {loanActions} from '../loans/slice';
import {noticeActions} from '../notifications/slice';
import {isOrder} from '../orders/selectors';
import {ordersActions} from '../orders/slice';
import {rewardsActions} from '../rewards/slice';
import {supportActions} from '../support/slice';
import {walletActions} from '../wallet/slice';
import * as server from './api';
import {applyPayMethods} from '../home/catalog';
import {balance as coinBalance, expiryInfo, SILVER} from '../../utils/rules';
import {isNewest, outdate, startRead} from './order';
import {toBreakdown, toJourney, toSegment, toBusiness, toCommunity, toLedger, toLoan, toMandate, toNotice, toTicket, toTransaction, toUser, toWallet, toWalletTxn} from './mappers';

const done = (r: PromiseSettledResult<unknown>): boolean => r.status === 'fulfilled';

type Store = {dispatch: Dispatch; getState: () => RootState};
const PAID_PARTS = ['profile', 'rewards', 'orders', 'wallet', 'hunt', 'launches', 'launch'] as const;

/** The parts that a payment, a refund or a Coin transfer can change. Returns how many calls worked. */
const syncPaid = async (read: number, {dispatch, getState}: Store): Promise<number> => {
  const [profile, balance, lots, ledger, hunt, orders, wallet, passbook, launches] = await Promise.allSettled([
    server.getProfile(), server.getBalance(), server.getLots(), server.getLedger(), getHunt(), server.getTransactions(), server.getWallet(), server.getPassbook(), getLaunches(),
  ]);
  // The user may have logged out while the calls were running. Their data must not come back.
  if (!getState().auth.token) {return 0;}
  const newProfile = profile.status === 'fulfilled' && isNewest('profile', read) ? profile.value.user : null;
  if (newProfile) {dispatch(authActions.applyUser(toUser(newProfile)));}
  if (lots.status === 'fulfilled' && ledger.status === 'fulfilled' && isNewest('rewards', read)) {
    const patch: Parameters<typeof rewardsActions.applyServer>[0] = {ledger: toLedger(lots.value, ledger.value)};
    if (balance.status === 'fulfilled') {
      patch.goldEarn = balance.value.gold.earn; patch.community = balance.value.gold.silver_achievers; patch.streak = balance.value.streak.count;
    }
    dispatch(rewardsActions.applyServer(patch));
  }
  if (hunt.status === 'fulfilled' && isNewest('hunt', read)) {dispatch(huntActions.applyServer(hunt.value));}
  if (launches.status === 'fulfilled' && isNewest('launches', read)) {dispatch(launchActions.applyServer(launches.value));}
  if (orders.status === 'fulfilled' && isNewest('orders', read)) {dispatch(ordersActions.applyServer(orders.value.map(toTransaction)));}
  if (wallet.status === 'fulfilled' && isNewest('wallet', read)) {
    dispatch(walletActions.applyServer(toWallet(wallet.value, passbook.status === 'fulfilled' ? passbook.value.map(toWalletTxn) : getState().wallet.txns)));
  }
  if (newProfile) {
    const {rewards, orders: mine} = getState();
    dispatch(rewardsActions.setRecent(newProfile.recent_brands ?? []));
    dispatch(rewardsActions.applyServer({preset: toSegment(newProfile.segment, {
      coins: coinBalance(rewards.ledger), silver: SILVER, soonCoins: expiryInfo(rewards.ledger).soonCoins, paid: mine.items.some(o => o.status === 'success' && isOrder(o)),
    })}));
  }
  // Without these the screens would show zeros as if they were the user's real numbers.
  if (![profile, lots, ledger, orders, wallet].every(done)) {dispatch(noticeActions.toast('Some of your data could not be loaded. Pull down to try again.'));}
  return [profile, balance, lots, ledger, orders, wallet].filter(done).length;
};

const syncRest = async (read: number, {dispatch, getState}: Store): Promise<number> => {
  const [mandates, loans, shop, notices, tickets, community, methods, breakdown, journey] = await Promise.allSettled([
    server.getMandates(), server.getLoans(), server.getShop(), server.getNotifications(), server.getTickets(),
    server.getCommunity(), server.getPayMethods(), server.getBreakdown(), server.getJourney(),
  ]);
  if (!getState().auth.token) {return 0;}
  if (breakdown.status === 'fulfilled' && isNewest('breakdown', read)) {dispatch(rewardsActions.applyServer({breakdown: toBreakdown(breakdown.value)}));}
  if (journey.status === 'fulfilled' && isNewest('journey', read)) {dispatch(rewardsActions.applyServer({journey: toJourney(journey.value)}));}
  if (mandates.status === 'fulfilled' && isNewest('mandates', read)) {dispatch(autoActions.applyServer(mandates.value.items.map(toMandate)));}
  if (loans.status === 'fulfilled' && isNewest('loans', read)) {dispatch(loanActions.applyServer(loans.value.loans.map(toLoan)));}
  if (shop.status === 'fulfilled' && isNewest('shop', read)) {dispatch(businessActions.applyServer(shop.value ? toBusiness(shop.value) : null));}
  if (notices.status === 'fulfilled' && isNewest('notices', read)) {dispatch(noticeActions.applyServer(notices.value.items.map(toNotice)));}
  if (tickets.status === 'fulfilled' && isNewest('tickets', read)) {dispatch(supportActions.applyServer(tickets.value.map(toTicket)));}
  if (community.status === 'fulfilled' && isNewest('community', read)) {dispatch(autoActions.applyCommunity(toCommunity(community.value)));}
  if (methods.status === 'fulfilled' && isNewest('methods', read)) {applyPayMethods(methods.value.items);}
  return [mandates, loans, shop, notices, tickets].filter(done).length;
};

/**
 * Loads the user's data from the backend into the slices. Every part is fetched on its own, so one failing call
 * leaves the rest of the screen working from what is already on the device.
 */
export const syncFromServer = createAsyncThunk<number, void, {state: RootState}>('sync/all', async (_, store) => {
  if (!store.getState().auth.token) {return 0;}
  const read = startRead();
  const [paid, rest] = await Promise.all([syncPaid(read, store), syncRest(read, store)]);
  return paid + rest;
});

/** How long a payment made on this phone explains a payment push. */
const OWN_PAYMENT_MS = 30000;
let ownPaymentAt = 0;
/** True shortly after a confirmed payment on this phone, unless the data could not be loaded after it. */
export const paidJustNow = (): boolean => Date.now() - ownPaymentAt < OWN_PAYMENT_MS;

/**
 * After money or Coins have moved: only what that can change. Answers that were asked for before it are dropped.
 * `confirmed` means that the server has booked a payment made on this phone, so the data read now includes it.
 */
export const syncAfterPayment = createAsyncThunk<number, {confirmed: boolean} | void, {state: RootState}>('sync/paid', async (arg, store) => {
  if (!store.getState().auth.token) {return 0;}
  const read = startRead();
  outdate(PAID_PARTS, read);
  if (arg?.confirmed) {ownPaymentAt = Date.now();}
  const worked = await syncPaid(read, store);
  if (arg?.confirmed && worked < 6) {ownPaymentAt = 0;}
  return worked;
});

/** What people the user invited can change: the community numbers and the Coins. */
export const syncReferral = createAsyncThunk<void, void, {state: RootState}>('sync/referral', async (_, {dispatch, getState}) => {
  if (!getState().auth.token) {return;}
  const read = startRead();
  const [community, lots, ledger] = await Promise.allSettled([server.getCommunity(), server.getLots(), server.getLedger()]);
  if (!getState().auth.token) {return;}
  if (community.status === 'fulfilled' && isNewest('community', read)) {dispatch(autoActions.applyCommunity(toCommunity(community.value)));}
  if (lots.status === 'fulfilled' && ledger.status === 'fulfilled' && isNewest('rewards', read)) {dispatch(rewardsActions.applyServer({ledger: toLedger(lots.value, ledger.value)}));}
});

/** The inbox alone. */
export const syncNotices = createAsyncThunk<void, void, {state: RootState}>('sync/notices', async (_, {dispatch, getState}) => {
  if (!getState().auth.token) {return;}
  const read = startRead();
  const {items} = await server.getNotifications();
  if (getState().auth.token && isNewest('notices', read)) {dispatch(noticeActions.applyServer(items.map(toNotice)));}
});
