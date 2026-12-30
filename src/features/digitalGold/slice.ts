import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import type {DigitalGoldState, GoldHome, OpenCoinOrder, OpenTrade, Rates} from './types';

const initial: DigitalGoldState = {};
/** An answer changes only the trade or order it belongs to: another user may have logged in while it was on its way. */
const slice = createSlice({
  name: 'digitalGold',
  initialState: initial,
  reducers: {
    setHome: (s, a: PayloadAction<GoldHome>) => {s.home = a.payload;},
    setRates: (s, a: PayloadAction<Rates>) => {s.rates = a.payload;},
    /** The server no longer accepts this price. The screen then asks for a new one. */
    dropRates: (s, a: PayloadAction<string>) => {if (s.rates?.blockId === a.payload) {delete s.rates;}},
    openTrade: (s, a: PayloadAction<OpenTrade>) => {s.openTrade = a.payload;},
    nameTrade: (s, a: PayloadAction<{requestId: string; id: string}>) => {if (s.openTrade?.requestId === a.payload.requestId) {s.openTrade.tradeId = a.payload.id;}},
    closeTrade: (s, a: PayloadAction<string>) => {if (s.openTrade?.requestId === a.payload) {delete s.openTrade;}},
    setCart: (s, a: PayloadAction<{sku: string; quantity: number}>) => {
      const cart = {...s.cart, [a.payload.sku]: a.payload.quantity};
      if (a.payload.quantity <= 0) {delete cart[a.payload.sku];}
      s.cart = cart;
    },
    clearCart: s => {delete s.cart;},
    openOrder: (s, a: PayloadAction<OpenCoinOrder>) => {s.openOrder = a.payload;},
    nameOrder: (s, a: PayloadAction<{requestId: string; id: string}>) => {if (s.openOrder?.requestId === a.payload.requestId) {s.openOrder.orderId = a.payload.id;}},
    closeOrder: (s, a: PayloadAction<string>) => {if (s.openOrder?.requestId === a.payload) {delete s.openOrder;}},
  },
});
export const digitalGoldActions = slice.actions;
export default slice.reducer;
