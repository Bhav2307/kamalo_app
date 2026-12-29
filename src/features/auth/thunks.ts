import {createAsyncThunk} from '@reduxjs/toolkit';
import {unregisterDevice} from '../../services/push';
import type {AppDispatch, RootState} from '../../app/store';
import {toUser} from '../sync/mappers';
import {pushToServer} from '../sync/push';
import {syncFromServer} from '../sync/thunks';
import {authActions} from './slice';
import * as authApi from './api';
import {digilockerTxn} from './digilockerTxn';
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
/** Returns the KYC level afterwards: the server may grant full KYC here, or still want the selfie. */
export const confirmDigilocker = createAsyncThunk<RootState['auth']['kyc'], string, {state: RootState; dispatch: AppDispatch}>(
  'auth/confirmDigilocker', async (txnId, {dispatch, getState}) => {
    await authApi.verifyDigilocker(txnId);
    await digilockerTxn.clear();
    await dispatch(syncFromServer());
    return getState().auth.kyc;
  });
/** The same for the code sent to the phone linked to the Aadhaar. */
export const confirmAadhaarOtp = createAsyncThunk<RootState['auth']['kyc'], {txnId: string; otp: string}, {state: RootState; dispatch: AppDispatch}>(
  'auth/confirmAadhaarOtp', async ({txnId, otp}, {dispatch, getState}) => {
    await authApi.verifyAadhaarOtp(txnId, otp);
    // A DigiLocker attempt that was left half-way must not reopen the waiting step.
    await digilockerTxn.clear();
    await dispatch(syncFromServer());
    return getState().auth.kyc;
  });
export const submitSelfie = createAsyncThunk('auth/submitSelfie', async () => {
  await authApi.liveness();
});

/** Ends onboarding. The server adds the 1,000 welcome Coins. */
export const completeOnboarding = createAsyncThunk<void, void, {state: RootState; dispatch: AppDispatch}>('auth/completeOnboarding', async (_, {dispatch, getState}) => {
  const {name, lang, interests} = getState().auth;
  const res = await authApi.finishOnboardingRemote({name: name.trim(), lang, interests});
  dispatch(authActions.applyUser(toUser(res.user)));
  dispatch(authActions.finishOnboarding());
  await dispatch(syncFromServer());
});

export const saveDetails = (d: {name: string; email: string}) => (dispatch: AppDispatch) => {
  dispatch(authActions.saveDetails(d));
  const name = d.name.trim();
  dispatch(pushToServer(() => authApi.updateProfile({...(name ? {name} : {}), email: d.email.trim()})));
};
export const changeLang = (lang: 'en' | 'hi') => (dispatch: AppDispatch) => {
  dispatch(authActions.setLang(lang));
  dispatch(pushToServer(() => authApi.updateProfile({lang})));
};
export const togglePref = (key: keyof RootState['auth']['prefs']) => (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(authActions.togglePref(key));
  dispatch(pushToServer(() => authApi.updateProfile({prefs: {[key]: getState().auth.prefs[key]}})));
};
/** The server is told first so that the refresh token stops working. The user is signed out on the device whatever the answer. */
export const logoutUser = () => async (dispatch: AppDispatch) => {
  await unregisterDevice();
  try {await authApi.logoutRemote();} catch {/* signing out on the device does not wait for the server */}
  dispatch(authActions.logout());
};
