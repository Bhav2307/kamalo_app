import {createAsyncThunk} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import {ApiError} from '../../services/apiClient';
import {Transaction, TxKind} from '../../types/models';
import {inr, fmt, randomDigits, uid} from '../../utils/format';
import {balance, coinDiscount} from '../../utils/rules';
import {messages} from '../../utils/validators';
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
    const coinsUsed = discount * 100;
    if (method === 'KAMALO Wallet' && state.wallet.bal < amount) {throw new Error(messages.walletLow);}
    if (inFlight) {throw new Error('A payment is already in progress');}
    inFlight = true;
    try {
      let ok = true;
      try {
        const intent = await createIntent({amount, method, coins_used: coinsUsed, purpose: request.title});
        await confirmPayment({intent_id: intent.intent_id, coins: request.coins, outcome: state.auth.failNext ? 'failure' : outcome});
      } catch (error) {
        if (error instanceof ApiError && error.status === 402) {ok = false;} else {throw error;}
      }
      const id = uid('TX');
      const kind: TxKind = request.kind === 'voucher' ? 'giftcard' : request.kind === 'walletAdd' ? 'wallet' : request.kind;
      const tx: Transaction = {
        id, ts: Date.now(), kind, title: request.title, brand: request.brand, amount, coins: request.coins, coinsUsed, method,
        status: ok ? 'success' : method === 'KAMALO Wallet' ? 'failed' : 'refund_pending',
        ref: request.ref,
        ...(ok ? {} : {reason: 'Bank did not confirm the payment in time'}),
        ...(ok && kind === 'giftcard' ? {code: `DEMO-${randomDigits(4)}-${randomDigits(4)}`, pin: randomDigits(6), revealed: false} : {}),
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
