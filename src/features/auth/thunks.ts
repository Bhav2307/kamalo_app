import {createAsyncThunk} from '@reduxjs/toolkit';
import * as authApi from './api';

export const requestOtp = createAsyncThunk('auth/requestOtp', async (phone: string) => {
  await authApi.sendOtp(phone);
  return phone;
});
export const confirmOtp = createAsyncThunk('auth/confirmOtp', async ({phone, code}: {phone: string; code: string}) =>
  authApi.verifyOtp(phone, code));
export const submitPan = createAsyncThunk('auth/submitPan', async (pan: string) => {
  await authApi.verifyPan(pan);
  return pan.toUpperCase();
});
export const submitSelfie = createAsyncThunk('auth/submitSelfie', async () => {
  await authApi.liveness();
});
