import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {seedMandates} from '../../data/seed';
import {Community, Mandate, Preset} from '../../types/models';
import {createMandate} from './thunks';
import {env} from '../../services/env';
import {AutoState} from './types';

export const autoFor = (preset: Preset): AutoState => ({mandates: seedMandates(preset), community: null, status: 'idle', error: null});
const slice = createSlice({
  name: 'auto',
  initialState: autoFor(env.useMock ? 'active' : 'new'),
  reducers: {
    loadPreset: (_s, a: PayloadAction<Preset>) => autoFor(a.payload),
    applyServer: (s, a: PayloadAction<Mandate[]>) => {s.mandates = a.payload;},
    applyCommunity: (s, a: PayloadAction<Community>) => {s.community = a.payload;},
    upsert: (s, a: PayloadAction<Mandate>) => {const i = s.mandates.findIndex(x => x.id === a.payload.id); if (i >= 0) {s.mandates[i] = a.payload;} else {s.mandates.unshift(a.payload);}},
    toggle: (s, a: PayloadAction<string>) => {const m = s.mandates.find(x => x.id === a.payload); if (m) {m.on = !m.on;}},
    cancel: (s, a: PayloadAction<string>) => {s.mandates = s.mandates.filter(x => x.id !== a.payload);},
  },
  extraReducers: b => {
    b.addCase(createMandate.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(createMandate.fulfilled, (s, a) => {s.status = 'idle'; s.mandates.unshift(a.payload);});
    b.addCase(createMandate.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not set up AutoPay';});
  },
});
export const autoActions = slice.actions;
export default slice.reducer;
