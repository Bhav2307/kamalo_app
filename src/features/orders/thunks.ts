import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {api, ApiError} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {balance, coinDiscount} from '../../utils/rules';
import {messages} from '../../utils/validators';
import {noticeActions} from '../notifications/slice';
import {toTransaction} from '../sync/mappers';
import {syncFromServer} from '../sync/thunks';
import type {ServerOrder} from '../sync/types';
import {Confirmed, confirmPayment, createIntent} from './api';
import {ordersActions} from './slice';
import {PayInput, PayResult} from './types';

let inFlight = false;

/** One checkout. The server works out the price, books the order and moves the Coins. A second call while the first is running is refused. */
export const pay = createAsyncThunk<PayResult, PayInput, {state: RootState}>(
  'orders/pay',
  async ({request, method, useCoins}, {dispatch, getState}) => {
    const state = getState();
    const withCoins = useCoins && !request.noCoins;
    const due = request.amount - (withCoins ? coinDiscount(request.amount, balance(state.rewards.ledger)) : 0);
    if (method === 'KAMALO Wallet' && state.wallet.bal < due) {throw new Error(messages.walletLow);}
    if (inFlight) {throw new Error('A payment is already in progress');}
    inFlight = true;
    try {
      const intent = await createIntent(request.server, method, withCoins);
      let ok = true;
      let res: Confirmed | undefined;
      try {
        res = await confirmPayment(intent.intent_id);
      } catch (error) {
        if (!(error instanceof ApiError)) {throw error;}
        const lost = error.status === 0 || error.status >= 500;
        if (error.status !== 402 && !lost) {throw error;}
        if (lost) {
          // The answer did not arrive, so the money may have moved. Do not call it a failure.
          dispatch(syncFromServer());
          throw new Error(messages.payUnknown);
        }
        ok = false;
        res = error.data as Confirmed | undefined;
        if (!res?.order) {throw error;}
      }
      dispatch(syncFromServer());
      if (!res?.order) {throw new Error(messages.payUnknown);}
      dispatch(ordersActions.upsert(toTransaction(res.order)));
      return {txId: res.order.id, ok, amount: res.order.amount, coins: ok ? res.coins_credited ?? res.order.coins : 0};
    } finally {
      inFlight = false;
    }
  },
);

/** The gift card code is held by the server until the user asks for it. */
export const revealOrder = (id: string) => async (dispatch: AppDispatch) => {
  try {dispatch(ordersActions.upsert(toTransaction(await api.post<ServerOrder>(endpoints.orderReveal(id)))));} catch (e) {
    dispatch(noticeActions.toast((e as Error).message || 'Something went wrong'));
  }
};

/** The list leaves out the reference, reason and refund date. The details screen asks for the whole order. */
export const loadOrder = (id: string) => async (dispatch: AppDispatch) => {
  try {dispatch(ordersActions.upsert(toTransaction(await api.get<ServerOrder>(endpoints.order(id)))));} catch {/* the list copy stays on screen */}
};
