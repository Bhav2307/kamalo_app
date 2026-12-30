import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {Loan} from '../../types/models';
import {LoanApplication, LoanState} from './types';

const slice = createSlice({
  name: 'loans',
  initialState: {items: [], applications: []} as LoanState,
  reducers: {
    applyServer: (s, a: PayloadAction<Loan[]>) => {s.items = a.payload;},
    applyApplications: (s, a: PayloadAction<LoanApplication[]>) => {s.applications = a.payload;},
    upsertApplication: (s, a: PayloadAction<LoanApplication>) => {
      // State saved by an older version of the app has no applications.
      const list = s.applications ?? [];
      s.applications = list.some(x => x.id === a.payload.id) ? list.map(x => (x.id === a.payload.id ? a.payload : x)) : [a.payload, ...list];
    },
  },
});
export const loanActions = slice.actions;
export default slice.reducer;
