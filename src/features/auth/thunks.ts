import {createAsyncThunk} from '@reduxjs/toolkit';
import type {RootState} from '../../app/store';
import * as authApi from './api';
import type {LoginResult} from './types';

export const requestOtp = createAsyncThunk('auth/requestOtp', async (phone: string) => {
  const res = await authApi.sendOtp(phone);
  return {phone, requestId: res.request_id ?? null};
});
export const confirmOtp = createAsyncThunk<LoginResult, {phone: string; code: string}, {state: RootState}>(
  'auth/confirmOtp', async ({phone, code}, {getState}) => authApi.verifyOtp(phone, code, getState().auth.requestId));
export const submitPan = createAsyncThunk('auth/submitPan', async ({pan, dob}: {pan: string; dob: string}) => {
  await authApi.verifyPan(pan, dob);
  return pan.toUpperCase();
});
export const submitSelfie = createAsyncThunk('auth/submitSelfie', async () => {
  await authApi.liveness();
});
