import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch} from '../../app/store';
import {Loan} from '../../types/models';
import {syncFromServer} from '../sync/thunks';
import {applyForLoan, requestFunds} from './api';

export interface LoanApplication {income: number; employment: string; lender: string; otp: string}
/** The server books the loan and its payout. Both are read back from it. */
export const acceptLoan = createAsyncThunk<Loan, {key: string; loan: Loan; app: LoanApplication}, {dispatch: AppDispatch}>('loans/accept', async ({key, loan, app}, {dispatch}) => {
  const sent = await applyForLoan({type: key, amount: loan.amt, tenure: loan.tenure, ...app});
  dispatch(syncFromServer());
  return {...loan, id: sent?.id};
});

export const submitFunding = createAsyncThunk('loans/funding', async (b: {name: string; stage: string; amount: number; pitch: string}) => {await requestFunds(b);});
