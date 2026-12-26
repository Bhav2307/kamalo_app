import {createAsyncThunk} from '@reduxjs/toolkit';
import {fmtDate, uid} from '../../utils/format';
import {DAY} from '../../utils/rules';
import {mandateIntent} from './api';

export const createMandate = createAsyncThunk('auto/create', async ({purpose, amount}: {purpose: string; amount: number}) => {
  await mandateIntent(purpose, amount);
  return {id: uid('UMN'), n: purpose, amt: amount, on: true, next: fmtDate(Date.now() + 5 * DAY), history: []};
});
