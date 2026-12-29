import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import type {CardState, PendingLoad, PrepaidHome} from './types';

const initial: CardState = {};
const slice = createSlice({
  name: 'card',
  initialState: initial,
  reducers: {
    setHome: (s, a: PayloadAction<PrepaidHome>) => {s.home = a.payload;},
    setPendingLoad: (s, a: PayloadAction<PendingLoad | undefined>) => {s.pendingLoad = a.payload;},
  },
});
export const cardActions = slice.actions;
export default slice.reducer;
