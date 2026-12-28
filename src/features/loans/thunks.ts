import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch} from '../../app/store';
import {env} from '../../services/env';
import {Loan} from '../../types/models';
import {inr, uid} from '../../utils/format';
import {ordersActions} from '../orders/slice';
import {syncFromServer} from '../sync/thunks';
import {applyForLoan, lendingProduct, requestFunds} from './api';

export interface LoanApplication {income: number; employment: string; lender: string; otp: string}
export const acceptLoan = createAsyncThunk<Loan, {key: string; loan: Loan; app?: LoanApplication}, {dispatch: AppDispatch}>('loans/accept', async ({key, loan, app}, {dispatch}) => {
  if (app && !env.useMock) {
    const sent = await applyForLoan({type: key, amount: loan.amt, tenure: loan.tenure, ...app});
    // The server books the loan and its payout. Take both from it.
    dispatch(syncFromServer());
    return {...loan, id: sent?.id};
  }
  await lendingProduct(key);
  dispatch(ordersActions.add({
    id: uid('TX'), ts: loan.ts, kind: 'loan', title: `${loan.name} disbursed · ${inr(loan.amt)}`, brand: null, amount: loan.amt, coins: 0,
    status: 'success', method: loan.lender,
  }));
  return {...loan, id: uid('LN')};
});

export const submitFunding = createAsyncThunk('loans/funding', async (b: {name: string; stage: string; amount: number; pitch: string}) => {
  if (!env.useMock) {await requestFunds(b);}
});
