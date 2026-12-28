import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {Transaction} from '../../types/models';
import {OrdersState, PendingPay} from './types';

const initial: OrdersState = {items: [], status: 'idle', error: null};
const slice = createSlice({
  name: 'orders',
  initialState: initial,
  reducers: {
    addPending: (s, a: PayloadAction<PendingPay>) => {s.pending = [...(s.pending ?? []).filter(p => p.intentId !== a.payload.intentId), a.payload];},
    removePending: (s, a: PayloadAction<string>) => {s.pending = (s.pending ?? []).filter(p => p.intentId !== a.payload);},
    applyServer: (s, a: PayloadAction<Transaction[]>) => {s.items = a.payload;},
    upsert: (s, a: PayloadAction<Transaction>) => {
      const i = s.items.findIndex(x => x.id === a.payload.id);
      if (i >= 0) {s.items[i] = {...s.items[i], ...a.payload};} else {s.items.unshift(a.payload);}
    },
  },
});
export const ordersActions = slice.actions;
export default slice.reducer;
