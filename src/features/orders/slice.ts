import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {seedTransactions} from '../../data/seed';
import {Preset, Transaction} from '../../types/models';
import {env} from '../../services/env';
import {OrdersState} from './types';

export const ordersFor = (preset: Preset): OrdersState => ({items: seedTransactions(preset), status: 'idle', error: null});
const slice = createSlice({
  name: 'orders',
  initialState: ordersFor(env.useMock ? 'active' : 'new'),
  reducers: {
    loadPreset: (_s, a: PayloadAction<Preset>) => ordersFor(a.payload),
    applyServer: (s, a: PayloadAction<Transaction[]>) => {s.items = a.payload;},
    upsert: (s, a: PayloadAction<Transaction>) => {
      const i = s.items.findIndex(x => x.id === a.payload.id);
      if (i >= 0) {s.items[i] = {...s.items[i], ...a.payload};} else {s.items.unshift(a.payload);}
    },
    add: (s, a: PayloadAction<Transaction>) => {s.items.unshift(a.payload);},
    reveal: (s, a: PayloadAction<string>) => {const t = s.items.find(x => x.id === a.payload); if (t) {t.revealed = true;}},
    markRefunded: (s, a: PayloadAction<string>) => {const t = s.items.find(x => x.id === a.payload); if (t && t.status === 'refund_pending') {t.status = 'refunded';}},
    setStatus: (s, a: PayloadAction<OrdersState['status']>) => {s.status = a.payload;},
  },
});
export const ordersActions = slice.actions;
export default slice.reducer;
