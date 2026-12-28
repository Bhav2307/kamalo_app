import {createAsyncThunk} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {env} from '../../services/env';
import {authActions} from '../auth/slice';
import {autoActions} from '../auto/slice';
import {businessActions} from '../business/slice';
import {cardActions} from '../card/slice';
import {loanActions} from '../loans/slice';
import {noticeActions} from '../notifications/slice';
import {ordersActions} from '../orders/slice';
import {rewardsActions} from '../rewards/slice';
import {supportActions} from '../support/slice';
import {walletActions} from '../wallet/slice';
import * as server from './api';
import {applyPayMethods} from '../home/catalog';
import {balance as coinBalance, expiryInfo, SILVER} from '../../utils/rules';
import {toBreakdown, toJourney, toSegment, toBusiness, toCommunity, toCard, toLedger, toLoan, toMandate, toNotice, toTicket, toTransaction, toUser, toWalletTxn} from './mappers';

const done = (r: PromiseSettledResult<unknown>): boolean => r.status === 'fulfilled';
const flags = (items?: {done: boolean}[]) => (items && items.length === 4 ? items.map(i => i.done) : undefined);

/**
 * Loads the user's data from the backend into the slices. Every part is fetched on its own, so one failing call
 * leaves the rest of the screen working from what is already on the device.
 * With the built-in mock (USE_MOCK=true) there is nothing to load, so the demo data stays as it is.
 */
export const syncFromServer = createAsyncThunk<number, void, {state: RootState}>('sync/all', async (_, {dispatch, getState}) => {
  if (env.useMock || !getState().auth.token) {return 0;}
  const [profile, balance, lots, ledger, missions, orders, wallet, passbook, mandates, card, loans, shop, notices, tickets, community, methods, breakdown, journey] = await Promise.allSettled([
    server.getProfile(), server.getBalance(), server.getLots(), server.getLedger(), server.getMissions(), server.getOrders(), server.getWallet(),
    server.getPassbook(), server.getMandates(), server.getCard(), server.getLoans(), server.getShop(), server.getNotifications(), server.getTickets(),
    server.getCommunity(), server.getPayMethods(), server.getBreakdown(), server.getJourney(),
  ]);
  // The user may have logged out while the calls were running. Their data must not come back.
  if (!getState().auth.token) {return 0;}
  if (profile.status === 'fulfilled') {
    dispatch(authActions.applyUser(toUser(profile.value.user)));
  }
  if (lots.status === 'fulfilled' && ledger.status === 'fulfilled') {
    const patch: Parameters<typeof rewardsActions.applyServer>[0] = {ledger: toLedger(lots.value, ledger.value)};
    if (balance.status === 'fulfilled') {
      patch.goldEarn = balance.value.gold.earn; patch.community = balance.value.gold.silver_achievers; patch.streak = balance.value.streak.count;
    }
    if (missions.status === 'fulfilled') {
      patch.mission = flags(missions.value.treasure.items); patch.drive = flags(missions.value.drive.items);
      if (!patch.mission) {delete patch.mission;}
      if (!patch.drive) {delete patch.drive;}
    }
    dispatch(rewardsActions.applyServer(patch));
  }
  if (breakdown.status === 'fulfilled') {dispatch(rewardsActions.applyServer({breakdown: toBreakdown(breakdown.value)}));}
  if (journey.status === 'fulfilled') {dispatch(rewardsActions.applyServer({journey: toJourney(journey.value)}));}
  if (orders.status === 'fulfilled') {dispatch(ordersActions.applyServer(orders.value.map(toTransaction)));}
  if (wallet.status === 'fulfilled') {
    dispatch(walletActions.applyServer({bal: wallet.value.balance, txns: passbook.status === 'fulfilled' ? passbook.value.map(toWalletTxn) : getState().wallet.txns, people: wallet.value.people ?? []}));
  }
  if (mandates.status === 'fulfilled') {dispatch(autoActions.applyServer(mandates.value.items.map(toMandate)));}
  if (card.status === 'fulfilled' && card.value) {dispatch(cardActions.applyServer(toCard(card.value)));}
  if (loans.status === 'fulfilled') {dispatch(loanActions.applyServer(loans.value.loans.map(toLoan)));}
  if (shop.status === 'fulfilled') {dispatch(businessActions.applyServer(shop.value ? toBusiness(shop.value) : null));}
  if (notices.status === 'fulfilled') {dispatch(noticeActions.applyServer(notices.value.items.map(toNotice)));}
  if (tickets.status === 'fulfilled') {dispatch(supportActions.applyServer(tickets.value.map(toTicket)));}
  if (community.status === 'fulfilled') {dispatch(autoActions.applyCommunity(toCommunity(community.value)));}
  if (methods.status === 'fulfilled') {applyPayMethods(methods.value.items);}
  if (profile.status === 'fulfilled') {
    const {rewards, orders: mine} = getState();
    const sent = profile.value.user;
    dispatch(rewardsActions.setRecent(sent.recent_brands ?? []));
    dispatch(rewardsActions.applyServer({preset: toSegment(sent.segment, {
      coins: coinBalance(rewards.ledger), silver: SILVER, soonCoins: expiryInfo(rewards.ledger).soonCoins, paid: mine.items.some(o => o.status === 'success'),
    })}));
  }
  // Without these the screens would show zeros as if they were the user's real numbers.
  if (![profile, lots, ledger, orders, wallet].every(done)) {dispatch(noticeActions.toast('Some of your data could not be loaded. Pull down to try again.'));}
  return [profile, balance, lots, ledger, orders, wallet, mandates, card, loans, shop, notices, tickets].filter(done).length;
});
