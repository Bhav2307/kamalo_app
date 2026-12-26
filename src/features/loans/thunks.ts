import {createAsyncThunk} from '@reduxjs/toolkit';
import {Loan} from '../../types/models';
import {inr, uid} from '../../utils/format';
import {ordersActions} from '../orders/slice';
import {lendingProduct} from './api';

export const acceptLoan = createAsyncThunk('loans/accept', async ({key, loan}: {key: string; loan: Loan}, {dispatch}) => {
  await lendingProduct(key);
  dispatch(ordersActions.add({
    id: uid('TX'), ts: loan.ts, kind: 'loan', title: `${loan.name} disbursed · ${inr(loan.amt)}`, brand: null, amount: loan.amt, coins: 0,
    status: 'success', method: loan.lender,
  }));
  return loan;
});
