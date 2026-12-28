import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {Transaction} from '../../types/models';
import {OrdersState} from './types';

const initial: OrdersState = {items: [], status: 'idle', error: null};
const slice = createSlice({
  name: 'orders',
  initialState: initial,
  reducers: {
    applyServer: (s, a: PayloadAction<Transaction[]>) => {s.items = a.payload;},
    upsert: (s, a: PayloadAction<Transaction>) => {
      const i = s.items.findIndex(x => x.id === a.payload.id);
      if (i >= 0) {s.items[i] = {...s.items[i], ...a.payload};} else {s.items.unshift(a.payload);}
    },
  },
});
export const ordersActions = slice.actions;
export default slice.reducer;
