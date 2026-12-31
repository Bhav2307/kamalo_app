import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import type {CardState, PendingLoad, PhysicalCard, PrepaidHome} from './types';

const initial: CardState = {};
const slice = createSlice({
  name: 'card',
  initialState: initial,
  reducers: {
    setHome: (s, a: PayloadAction<PrepaidHome>) => {
      const {physical, ...home} = a.payload;
      s.home = home;
      if (physical === undefined) {return;}
      // The fee is only in the answer to the order, so it is carried over.
      s.physical = physical ? {...(s.physical?.fee ? {fee: s.physical.fee} : {}), ...physical} : undefined;
    },
    setPhysical: (s, a: PayloadAction<PhysicalCard>) => {s.physical = a.payload;},
    setPendingLoad: (s, a: PayloadAction<PendingLoad | undefined>) => {s.pendingLoad = a.payload;},
  },
});
export const cardActions = slice.actions;
export default slice.reducer;
