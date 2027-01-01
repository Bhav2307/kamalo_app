import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {api, ApiError} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {CheckoutProof} from '../../services/razorpay';
import {openCheckout} from '../../services/razorpay';
import {colors} from '../../theme';
import {paidTotal, uuid} from '../../utils/format';
import {balance, coinDiscount} from '../../utils/rules';
import {messages} from '../../utils/validators';
import {noticeActions} from '../notifications/slice';
import {toProvider, toTransaction} from '../sync/mappers';
import {syncAfterPayment} from '../sync/thunks';
import type {ServerOrder} from '../sync/types';
import {tripProvider} from '../travel/rules';
import {Confirmed, confirmPayment, createIntent, METHOD_ID} from './api';
import {isConfirming} from './selectors';
import {ordersActions} from './slice';
import {PayInput, PayResult, PayReview} from './types';

let inFlight = false;
let resuming = false;
const CONFIRM_TRIES = 3;
const RETRY_MS = 1000;

/** The name survives into the rejected action, so the screen can tell these apart from a failed payment. */
const named = (name: 'PayCancelled' | 'PayPending' | 'TripClosed' | 'AddressGone', message: string) => Object.assign(new Error(message), {name});
/** Before any money moves: the fare has expired (410), or the trip is already paid (409). */
const isTripClosed = (e: unknown): e is ApiError => e instanceof ApiError && (e.status === 409 || e.status === 410);
/** The chosen delivery address is not in the address book any more. */
const isAddressGone = (e: unknown) => e instanceof ApiError && e.status === 404 && (e.data as {field?: string} | null | undefined)?.field === 'address_id';
/** The fee for full KYC may come back without an order. */
const isPaid = (res: Confirmed) => res.status === 'SUCCESS';
const isLost = (e: ApiError) => e.status === 0 || e.status >= 500;

/** Confirms, waiting and asking again while the server says the payment is not complete yet (409). A refused payment (402) with its order is an answer, not an error. */
const settle = async (intentId: string, proof?: CheckoutProof, travel = false): Promise<{ok: boolean; res: Confirmed; message?: string}> => {
  for (let attempt = 1; ; attempt++) {
    try {
      return {ok: true, res: await confirmPayment(intentId, proof, travel)};
    } catch (error) {
      if (!(error instanceof ApiError)) {throw error;}
      const res = error.data as Confirmed | undefined;
      if (error.status === 402 && res?.order) {return {ok: false, res, message: error.message};}
      // Without Razorpay, 409 is the final answer about a trip: nothing was charged.
      if (error.status !== 409 || (travel && !proof) || attempt >= CONFIRM_TRIES) {throw error;}
      await new Promise<void>(r => setTimeout(r, RETRY_MS));
    }
  }
};

/**
 * One checkout. The server works out the price, Razorpay collects the money and the server books the order and moves the Coins.
 * A second call while the first is running is refused.
 */
export const pay = createAsyncThunk<PayResult | PayReview, PayInput, {state: RootState}>(
  'orders/pay',
  async ({request, method, useCoins, requestId, approvedTotal}, {dispatch, getState}) => {
    const state = getState();
    const withCoins = useCoins && !request.noCoins;
    const due = request.amount - (withCoins ? coinDiscount(request.amount, balance(state.rewards.ledger)) : 0);
    if (method === 'KAMALO Wallet' && state.wallet.bal < due) {throw new Error(messages.walletLow);}
    if (inFlight) {throw new Error('A payment is already in progress');}
    inFlight = true;
    const travel = request.kind === 'travel';
    const kycFee = request.kind === 'kycFee';
    try {
      const intent = await createIntent(request.server, method, withCoins, requestId ?? uuid(), state.auth.name)
        .catch(e => {throw travel && isTripClosed(e) ? named('TripClosed', e.message) : isAddressGone(e) ? named('AddressGone', messages.addressGone) : e;});
      const total = intent.total ?? intent.payable ?? due;
      if (approvedTotal !== undefined && (approvedTotal === null || Math.abs(total - approvedTotal) > 0.005)) {
        return {review: {amount: intent.amount ?? request.amount, payable: intent.payable ?? due, platformFee: intent.platform_fee ?? 0, feeGst: intent.fee_gst ?? 0, total}};
      }
      if (method === 'KAMALO Wallet' && state.wallet.bal < total) {throw new Error(messages.walletLow);}

      let proof: CheckoutProof | undefined;
      if (intent.razorpay) {
        try {
          proof = await openCheckout(intent.razorpay, {
            description: request.title, method: METHOD_ID[method], contact: state.auth.phone, email: state.auth.email || undefined, color: colors.copper,
          });
        } catch {
          throw named('PayCancelled', 'Payment was not completed');
        }
        // Money has moved. Remember the proof until the server has answered, even if the app closes.
        dispatch(ordersActions.addPending({intentId: intent.intent_id, razorpay_payment_id: proof.razorpay_payment_id, razorpay_signature: proof.razorpay_signature, ...(travel ? {travel} : {}), ...(kycFee ? {kycFee} : {})}));
      }

      let done: Awaited<ReturnType<typeof settle>>;
      try {
        done = await settle(intent.intent_id, proof, travel);
      } catch (error) {
        if (!(error instanceof ApiError)) {throw error;}
        dispatch(syncAfterPayment());
        // The answer did not arrive, so the money may have moved. Do not call it a failure.
        if (isLost(error)) {throw named('PayPending', messages.payUnknown);}
        if (proof && (error.status === 409 || error.status === 401)) {throw named('PayPending', error.message);}
        dispatch(ordersActions.removePending(intent.intent_id));
        if (travel && !proof && isTripClosed(error)) {throw named('TripClosed', error.message);}
        throw error;
      }
      const {ok, res, message} = done;
      dispatch(syncAfterPayment({confirmed: ok && !!res.order}));
      if (kycFee && ok && !res.order && isPaid(res)) {
        dispatch(ordersActions.removePending(intent.intent_id));
        return {txId: '', ok: true, amount: total, coins: 0};
      }
      if (!res.order) {throw named('PayPending', messages.payUnknown);}
      dispatch(ordersActions.removePending(intent.intent_id));
      const mapped = toTransaction(res.order);
      // A paid trip without a result is still being booked. It must not look booked.
      const provider = toProvider(res.provider_status) ?? mapped.provider ?? (travel && ok ? tripProvider(res.travel_status) ?? 'pending' : undefined);
      const order = provider ? {...mapped, provider} : mapped;
      dispatch(ordersActions.upsert(order));
      // A refused recharge or bill still answers SUCCESS, because the money was taken. It has been refunded.
      const good = ok && provider !== 'failed';
      return {txId: order.id, ok: good, amount: intent.total ?? paidTotal(order), coins: good ? res.coins_credited ?? res.order.coins : 0, ...(provider ? {provider} : {}), ...(good && res.hunt_card ? {huntCard: res.hunt_card} : {}),
        ...(travel ? {orderStatus: order.status, ...(message ? {message} : {})} : {})};
    } finally {
      inFlight = false;
    }
  },
);

/** Finishes payments that Razorpay took but the server never confirmed: a lost network, or the app closing. */
export const resumePayments = createAsyncThunk<void, void, {state: RootState}>('orders/resume', async (_, {dispatch, getState}) => {
  const pending = getState().orders.pending ?? [];
  if (!pending.length || !getState().auth.token || inFlight || resuming) {return;}
  resuming = true;
  try {
    let settled = false;
    for (const {intentId, travel, kycFee, ...proof} of pending) {
      try {
        const {res} = await settle(intentId, proof, travel);
        if (!res.order && !(kycFee && isPaid(res))) {continue;}
        if (res.order) {dispatch(ordersActions.upsert(toTransaction(res.order)));}
      } catch (error) {
        // Only a wrong or unknown payment can never succeed. Anything else is tried again later.
        if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 422)) {continue;}
      }
      dispatch(ordersActions.removePending(intentId));
      settled = true;
    }
    if (settled) {
      dispatch(syncAfterPayment());
      dispatch(noticeActions.toast('An earlier payment was updated. Check My Orders.'));
    }
  } finally {
    resuming = false;
  }
});

/** The gift card code is held by the server until the user asks for it. */
export const revealOrder = (id: string) => async (dispatch: AppDispatch) => {
  try {dispatch(ordersActions.upsert(toTransaction(await api.post<ServerOrder>(endpoints.orderReveal(id)))));} catch (e) {
    dispatch(noticeActions.toast((e as Error).message || 'Something went wrong'));
  }
};

/** The list leaves out the reference, reason and refund date. The details screen asks for the whole order. */
export const loadOrder = (id: string) => async (dispatch: AppDispatch, getState: () => RootState) => {
  try {
    const fresh = toTransaction(await api.get<ServerOrder>(endpoints.order(id)));
    const before = getState().orders.items.find(o => o.id === id);
    dispatch(ordersActions.upsert(fresh));
    // The operator has answered. A failure brings a refund and takes the Coins back.
    if (before && isConfirming(before) && !isConfirming({...before, ...fresh})) {dispatch(syncAfterPayment());}
  } catch {/* the list copy stays on screen */}
};
