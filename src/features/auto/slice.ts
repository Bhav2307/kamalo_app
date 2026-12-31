import {createSlice, isPending, isRejected, PayloadAction} from '@reduxjs/toolkit';
import {Community, Mandate} from '../../types/models';
import {confirmMandate, startMandate} from './thunks';
import {AutoState, MandateFailure} from './types';

const initial: AutoState = {mandates: [], community: null, status: 'idle', error: null};
const slice = createSlice({
  name: 'auto',
  initialState: initial,
  reducers: {
    applyServer: (s, a: PayloadAction<Mandate[]>) => {s.mandates = a.payload;},
    applyCommunity: (s, a: PayloadAction<Community>) => {s.community = a.payload;},
    upsert: (s, a: PayloadAction<Mandate>) => {const i = s.mandates.findIndex(x => x.id === a.payload.id); if (i >= 0) {s.mandates[i] = a.payload;} else {s.mandates.unshift(a.payload);}},
    toggle: (s, a: PayloadAction<string>) => {const m = s.mandates.find(x => x.id === a.payload); if (m) {m.on = !m.on;}},
    cancel: (s, a: PayloadAction<string>) => {s.mandates = s.mandates.filter(x => x.id !== a.payload);},
  },
  extraReducers: b => {
    b.addCase(startMandate.fulfilled, s => {s.status = 'idle';});
    b.addCase(confirmMandate.fulfilled, (s, a) => {s.status = 'idle'; s.mandates = [a.payload, ...s.mandates.filter(x => x.id !== a.payload.id)];});
    b.addMatcher(isPending(startMandate, confirmMandate), s => {s.status = 'loading'; s.error = null;});
    b.addMatcher(isRejected(startMandate, confirmMandate), (s, a) => {s.status = 'error'; s.error = (a.payload as MandateFailure | undefined)?.message ?? a.error.message ?? 'Could not set up AutoPay';});
  },
});
export const autoActions = slice.actions;
export default slice.reducer;
