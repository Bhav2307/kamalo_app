import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {uuid} from '../../utils/format';
import {messages} from '../../utils/validators';
import {noticeActions} from '../notifications/slice';
import {isNewest, startRead} from '../sync/order';
import {loadWallet} from '../wallet/thunks';
import {fetchCoinOrder, fetchTrade, getGoldHome, getRates, postCoinOrder, postTrade, registerGold, ServerCoinOrder, ServerTrade, toCoinOrder, toTrade} from './api';
import {cutGrams} from './math';
import {readAnswer, readError} from './outcome';
import {digitalGoldActions} from './slice';
import type {CoinOrder, CoinOrderInput, GoldHome, OpenCoinOrder, OpenTrade, Outcome, Rates, Trade, TradeInput} from './types';

type Config = {state: RootState};

export const loadGoldHome = createAsyncThunk<GoldHome, void, Config>('digitalGold/home', async (_, {dispatch, getState}) => {
  const read = startRead();
  const home = await getGoldHome();
  // The user may have logged out in the meantime.
  if (getState().auth.token && isNewest('digitalGold', read)) {dispatch(digitalGoldActions.setHome(home));}
  return home;
});

export const loadRates = createAsyncThunk<Rates, void, Config>('digitalGold/rates', async (_, {dispatch, getState}) => {
  const read = startRead();
  const rates = await getRates();
  if (getState().auth.token && isNewest('goldRates', read)) {dispatch(digitalGoldActions.setRates(rates));}
  return rates;
});

export const openGoldAccount = createAsyncThunk<void, {pincode: string; email?: string}, Config>('digitalGold/register', async (input, {dispatch}) => {
  try {
    await registerGold(input);
  } catch (e) {
    // The account may exist already, or the answer was lost. What the server shows now decides.
    const read = await dispatch(loadGoldHome());
    if (loadGoldHome.fulfilled.match(read) && read.payload.registered) {return;}
    throw e;
  }
  await dispatch(loadGoldHome());
});

const TRADE = {map: toTrade, isDone: (s: string) => s === 'SUCCESS', unknown: messages.tradeUnknown};
/** After PENDING an order goes through many steps, and the server can add more. */
const ORDER = {map: toCoinOrder, isDone: (s: string) => s !== 'PENDING', unknown: messages.coinOrderUnknown};

/** Each is true while a request is on its way, so that a check does not run next to it. */
const busy = {trade: false, order: false};

const refresh = (dispatch: AppDispatch) => {dispatch(loadWallet()); dispatch(loadGoldHome());};

const sendTrade = async (trade: OpenTrade, again: boolean, dispatch: AppDispatch): Promise<Outcome<Trade>> => {
  busy.trade = true;
  try {
    let out: Outcome<Trade>;
    if (trade.tradeId) {
      // The server has this trade, so an error while asking for it changes nothing.
      try {out = readAnswer<ServerTrade, Trade>(await fetchTrade(trade.tradeId), TRADE);} catch {out = {status: 'PENDING', message: messages.tradeUnknown};}
    } else {
      try {out = readAnswer<ServerTrade, Trade>(await postTrade(trade), TRADE);} catch (e) {out = readError<ServerTrade, Trade>(e, again, TRADE);}
    }
    if (out.code === 'PRICE_CHANGED') {dispatch(digitalGoldActions.dropRates(trade.blockId));}
    if (out.status !== 'PENDING') {dispatch(digitalGoldActions.closeTrade(trade.requestId));}
    else if (out.item?.id) {dispatch(digitalGoldActions.nameTrade({requestId: trade.requestId, id: out.item.id}));}
    refresh(dispatch);
    return out;
  } finally {
    busy.trade = false;
  }
};

/**
 * Buys or sells once. The request is kept until the server gives a final answer, also when the app closes. While one is
 * open no other can start: use `checkTrade` for the open one.
 */
export const startTrade = createAsyncThunk<Outcome<Trade>, TradeInput, Config>('digitalGold/trade', async (input, {dispatch, getState}) => {
  if (busy.trade || getState().digitalGold.openTrade) {return {status: 'REFUSED', code: 'TRADE_OPEN', message: messages.tradeOpen};}
  const trade: OpenTrade = {...input, ...(input.side === 'sell' ? {grams: cutGrams(input.grams)} : {}), requestId: uuid()} as OpenTrade;
  dispatch(digitalGoldActions.openTrade(trade));
  return sendTrade(trade, false, dispatch as AppDispatch);
});

/** Asks about the open trade. Null when there is none, or while its answer is still on the way. */
export const checkTrade = createAsyncThunk<Outcome<Trade> | null, void, Config>('digitalGold/checkTrade', async (_, {dispatch, getState}) => {
  const trade = getState().digitalGold.openTrade;
  return trade && !busy.trade && getState().auth.token ? sendTrade(trade, true, dispatch as AppDispatch) : null;
});

const sendOrder = async (order: OpenCoinOrder, again: boolean, dispatch: AppDispatch): Promise<Outcome<CoinOrder>> => {
  busy.order = true;
  try {
    let out: Outcome<CoinOrder>;
    if (order.orderId) {
      try {out = readAnswer<ServerCoinOrder, CoinOrder>(await fetchCoinOrder(order.orderId), ORDER);} catch {out = {status: 'PENDING', message: messages.coinOrderUnknown};}
    } else {
      try {out = readAnswer<ServerCoinOrder, CoinOrder>(await postCoinOrder(order), ORDER);} catch (e) {out = readError<ServerCoinOrder, CoinOrder>(e, again, ORDER);}
    }
    if (out.status !== 'PENDING') {dispatch(digitalGoldActions.closeOrder(order.requestId));}
    else if (out.item?.id) {dispatch(digitalGoldActions.nameOrder({requestId: order.requestId, id: out.item.id}));}
    refresh(dispatch);
    return out;
  } finally {
    busy.order = false;
  }
};

/** Orders coins once, in the same way as `startTrade`. */
export const placeCoinOrder = createAsyncThunk<Outcome<CoinOrder>, CoinOrderInput, Config>('digitalGold/order', async (input, {dispatch, getState}) => {
  if (busy.order || getState().digitalGold.openOrder) {return {status: 'REFUSED', code: 'ORDER_OPEN', message: messages.coinOrderOpen};}
  const order: OpenCoinOrder = {...input, requestId: uuid()};
  dispatch(digitalGoldActions.openOrder(order));
  return sendOrder(order, false, dispatch as AppDispatch);
});

/** Only when the user asks: if the first try never arrived, this places the order. */
export const checkCoinOrder = createAsyncThunk<Outcome<CoinOrder> | null, void, Config>('digitalGold/checkOrder', async (_, {dispatch, getState}) => {
  const order = getState().digitalGold.openOrder;
  return order && !busy.order && getState().auth.token ? sendOrder(order, true, dispatch as AppDispatch) : null;
});

/**
 * Finishes what was left open by a lost network or the app closing. A trade can be sent again on its own, because its price
 * expires within minutes. A coin order has no such limit and cannot be cancelled, so one the server may not have waits for the user.
 */
export const resumeDigitalGold = createAsyncThunk<void, void, Config>('digitalGold/resume', async (_, {dispatch, getState}) => {
  const {openTrade, openOrder} = getState().digitalGold;
  if (openTrade) {
    const out = await dispatch(checkTrade()).unwrap();
    if (out && out.status !== 'PENDING') {dispatch(noticeActions.toast(out.status === 'DONE' ? messages.tradeDone : messages.tradeNotDone));}
  }
  if (openOrder?.orderId) {
    const out = await dispatch(checkCoinOrder()).unwrap();
    if (out && out.status !== 'PENDING') {dispatch(noticeActions.toast(out.status === 'DONE' ? messages.coinOrderDone : messages.coinOrderNotDone));}
  }
});
