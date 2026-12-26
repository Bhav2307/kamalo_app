import {createSlice} from '@reduxjs/toolkit';
import {acceptLoan} from './thunks';
import {LoanState} from './types';

const slice = createSlice({
  name: 'loans',
  initialState: {items: [], status: 'idle', error: null} as LoanState,
  reducers: {reset: () => ({items: [], status: 'idle' as const, error: null})},
  extraReducers: b => {
    b.addCase(acceptLoan.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(acceptLoan.fulfilled, (s, a) => {s.status = 'idle'; s.items.unshift(a.payload);});
    b.addCase(acceptLoan.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not complete the application';});
  },
});
export const loanActions = slice.actions;
export default slice.reducer;
