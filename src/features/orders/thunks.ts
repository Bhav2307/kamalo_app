import {createAsyncThunk} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {api, ApiError} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {env} from '../../services/env';
import type {AppDispatch} from '../../app/store';
import {syncFromServer} from '../sync/thunks';
import {toTransaction} from '../sync/mappers';
import type {ServerOrder} from '../sync/types';
import {Transaction, TxKind} from '../../types/models';
import {inr, fmt, randomDigits, uid} from '../../utils/format';
import {balance, coinDiscount, RULES} from '../../utils/rules';
import {messages} from '../../utils/validators';
import {noticeActions} from '../notifications/slice';
import {notify} from '../notifications/thunks';
import {rewardsActions} from '../rewards/slice';
import {walletActions} from '../wallet/slice';
import {confirmPayment, createIntent} from './api';
import {ordersActions} from './slice';
import {PayInput, PayResult} from './types';

let inFlight = false;

/** One checkout. A second call while the first is running is refused (the original could pay twice here). */
export const pay = createAsyncThunk<PayResult, PayInput, {state: RootState}>(
  'orders/pay',
  async ({request, method, useCoins, outcome}, {dispatch, getState}) => {
    const state = getState();
    const coinsNow = balance(state.rewards.ledger);
    const discount = useCoins && !request.noCoins ? coinDiscount(request.amount, coinsNow) : 0;
    const amount = request.amount - discount;
    const coinsUsed = discount * RULES.coinsPerRupee;
    if (method === 'KAMALO Wallet' && state.wallet.bal < amount) {throw new Error(messages.walletLow);}
    if (inFlight) {throw new Error('A payment is already in progress');}
    inFlight = true;
    try {
      let ok = true;
      let serverOrder: ServerOrder | undefined;
      let credited = request.coins;
      try {
        const intent = await createIntent({amount, method, coins_used: coinsUsed, purpose: request.title}, request.server, useCoins && !request.noCoins);
        const outcomeNow = state.auth.failNext ? 'failure' : outcome;
        const res = await confirmPayment({intent_id: intent.intent_id, coins: request.coins, outcome: outcomeNow}, !!request.server);
        serverOrder = res?.order;
        credited = res?.coins_credited ?? credited;
      } catch (error) {
        if (error instanceof ApiError && error.status === 402) {ok = false; serverOrder = (error.data as {order?: ServerOrder} | undefined)?.order;} else {throw error;}
      }
      if (serverOrder) {
        // The server has booked the order, the Coins, the wallet and the inbox. Take its numbers instead of redoing them here.
        dispatch(ordersActions.upsert(toTransaction(serverOrder)));
        dispatch(syncFromServer());
        return {txId: serverOrder.id, ok, amount: serverOrder.amount, coins: ok ? credited : 0};
      }
      const id = uid('TX');
      const kind: TxKind = request.kind === 'voucher' ? 'giftcard' : request.kind === 'walletAdd' ? 'wallet' : request.kind;
      const tx: Transaction = {
        id, ts: Date.now(), kind, title: request.title, brand: request.brand, amount, coins: request.coins, coinsUsed, method,
        status: ok ? 'success' : method === 'KAMALO Wallet' ? 'failed' : 'refund_pending',
        ref: request.ref,
        ...(ok ? {} : {reason: 'Bank did not confirm the payment in time'}),
        ...(env.useMock && ok && kind === 'giftcard' ? {code: `DEMO-${randomDigits(4)}-${randomDigits(4)}`, pin: randomDigits(6), revealed: false} : {}),
      };
      dispatch(ordersActions.add(tx));
      if (ok) {
        if (coinsUsed) {dispatch(rewardsActions.spend({coins: coinsUsed, desc: `Used at checkout · ${request.title}`}));}
        if (method === 'KAMALO Wallet') {dispatch(walletActions.move({title: `Paid · ${request.title}`, amt: -amount}));}
        if (request.kind === 'walletAdd') {dispatch(walletActions.move({title: `Added from ${method}`, amt: amount}));}
        dispatch(rewardsActions.earn({coins: request.coins, desc: request.title}));
        dispatch(rewardsActions.paymentDone(request.brand));
        dispatch(notify({cat: 'payments', title: 'Payment successful', body: `${inr(amount)} · ${request.title}. You earned ${fmt(request.coins)} Coins.`, link: {screen: 'OrderDetails', params: {id}}}));
      } else {
        dispatch(notify({cat: 'payments', title: 'Payment failed', body: `${inr(amount)} · ${request.title}`, link: {screen: method === 'KAMALO Wallet' ? 'OrderDetails' : 'RefundStatus', params: {id}}}));
      }
      return {txId: id, ok, amount, coins: request.coins};
    } finally {
      inFlight = false;
    }
  },
);

const failToast = (dispatch: AppDispatch, e: unknown) => dispatch(noticeActions.toast((e as Error).message || 'Something went wrong'));

/** The gift card code is held by the server until the user asks for it. */
export const revealOrder = (id: string) => async (dispatch: AppDispatch) => {
  if (env.useMock) {dispatch(ordersActions.reveal(id)); return;}
  try {dispatch(ordersActions.upsert(toTransaction(await api.post<ServerOrder>(endpoints.orderReveal(id)))));} catch (e) {failToast(dispatch, e);}
};

/** The list leaves out the reference, reason and refund date. The details screen asks for the whole order. */
export const loadOrder = (id: string) => async (dispatch: AppDispatch) => {
  if (env.useMock) {return;}
  try {dispatch(ordersActions.upsert(toTransaction(await api.get<ServerOrder>(endpoints.order(id)))));} catch {/* the list copy stays on screen */}
};

/** Test button on Refund status: the server credits the refund; the demo does it on the device. */
export const creditRefund = (id: string) => async (dispatch: AppDispatch, getState: () => RootState) => {
  const tx = getState().orders.items.find(x => x.id === id);
  if (!tx) {return;}
  if (env.useMock) {
    dispatch(ordersActions.markRefunded(id));
    dispatch(notify({cat: 'payments', title: 'Refund credited', body: `${inr(tx.amount)} is back in your account.`, link: {screen: 'RefundStatus', params: {id}}}));
    return;
  }
  try {
    dispatch(ordersActions.upsert(toTransaction(await api.post<ServerOrder>(endpoints.orderTestRefund(id)))));
    dispatch(syncFromServer());
  } catch (e) {failToast(dispatch, e);}
};
