import {createSlice, isPending, isRejected, PayloadAction} from '@reduxjs/toolkit';
import {Community, Mandate} from '../../types/models';
import {confirmMandate, startMandate} from './thunks';
import {AutoState, MandateFailure, WaitingMandate} from './types';

const initial: AutoState = {mandates: [], community: null, status: 'idle', error: null};
const slice = createSlice({
  name: 'auto',
  initialState: initial,
  reducers: {
    applyServer: (s, a: PayloadAction<Mandate[]>) => {s.mandates = a.payload;},
    applyCommunity: (s, a: PayloadAction<Community>) => {s.community = a.payload;},
    upsert: (s, a: PayloadAction<Mandate>) => {const i = s.mandates.findIndex(x => x.id === a.payload.id); if (i >= 0) {s.mandates[i] = a.payload;} else {s.mandates.unshift(a.payload);}},
    setWaiting: (s, a: PayloadAction<WaitingMandate>) => {s.waiting = [...(s.waiting ?? []).filter(w => w.id !== a.payload.id), a.payload];},
    endWaiting: (s, a: PayloadAction<string>) => {s.waiting = (s.waiting ?? []).filter(w => w.id !== a.payload);},
    toggle: (s, a: PayloadAction<string>) => {const m = s.mandates.find(x => x.id === a.payload); if (m) {m.on = !m.on;}},
    cancel: (s, a: PayloadAction<string>) => {s.mandates = s.mandates.filter(x => x.id !== a.payload);},
  },
  extraReducers: b => {
    b.addCase(startMandate.fulfilled, s => {s.status = 'idle';});
    b.addCase(confirmMandate.fulfilled, (s, a) => {
      s.status = 'idle';
      if (a.payload) {const made = a.payload; s.mandates = [made, ...s.mandates.filter(x => x.id !== made.id)];}
    });
    b.addMatcher(isPending(startMandate, confirmMandate), s => {s.status = 'loading'; s.error = null;});
    b.addMatcher(isRejected(startMandate, confirmMandate), (s, a) => {s.status = 'error'; s.error = (a.payload as MandateFailure | undefined)?.message ?? a.error.message ?? 'Could not set up AutoPay';});
  },
});
export const autoActions = slice.actions;
export default slice.reducer;
