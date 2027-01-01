import {createAsyncThunk} from '@reduxjs/toolkit';
import {ApiError, isUnclear} from '../../services/apiClient';
import {unregisterDevice} from '../../services/push';
import type {AppDispatch, RootState} from '../../app/store';
import {getProfile} from '../sync/api';
import {toUser} from '../sync/mappers';
import {outdate, startRead} from '../sync/order';
import {pushToServer} from '../sync/push';
import {syncFromServer} from '../sync/thunks';
import {authActions} from './slice';
import * as authApi from './api';
import {digilockerTxn, hyperkycTxn} from './kycTxn';
import type {HyperKycStatus, LoginResult, ProfilePatch, SelfieFailure} from './types';

export const requestOtp = createAsyncThunk('auth/requestOtp', async (phone: string) => {
  const res = await authApi.sendOtp(phone);
  return {phone, requestId: res.request_id ?? null};
});
export const confirmOtp = createAsyncThunk<LoginResult, {phone: string; code: string; referral?: string}, {state: RootState}>(
  'auth/confirmOtp', async ({phone, code, referral}, {getState}) => authApi.verifyOtp(phone, code, getState().auth.requestId, referral));
export const submitPan = createAsyncThunk('auth/submitPan', async ({pan, dob, gender}: {pan: string; dob: string; gender?: string}, {dispatch}) => {
  await authApi.verifyPan(pan, dob, gender);
  dispatch(authActions.patchProfile({dob, ...(gender ? {gender} : {})}));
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
/** Asks the server how a HyperVerge check ended. `approved` only once the user's profile says that KYC is full. */
export const confirmHyperkyc = createAsyncThunk<HyperKycStatus, string, {state: RootState; dispatch: AppDispatch}>(
  'auth/confirmHyperkyc', async (transactionId, {dispatch, getState}) => {
    const status = await authApi.verifyHyperkyc(transactionId);
    // A rejected check is kept too: a person may still approve it later.
    if (status !== 'approved') {return status;}
    await dispatch(syncFromServer());
    if (getState().auth.kyc !== 'full') {return 'review';}
    await hyperkycTxn.clear();
    return status;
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
/** Succeeds only when the server says that KYC is full. */
export const submitSelfie = createAsyncThunk<void, string, {state: RootState; dispatch: AppDispatch; rejectValue: SelfieFailure}>(
  'auth/submitSelfie', async (photoUri, {dispatch, getState, rejectWithValue}) => {
    try {
      if (await authApi.sendSelfie(photoUri)) {return;}
      return rejectWithValue({next: 'aadhaar', message: 'The selfie check did not finish. Verify your Aadhaar again.'});
    } catch (e) {
      const message = (e as Error).message;
      const status = e instanceof ApiError ? e.status : null;
      if (status === 503) {return rejectWithValue({next: 'aadhaar', message});}
      // No clear answer, or a used token: an earlier upload may have worked, so the server is asked before the user repeats anything.
      if (status !== null && (status === 409 || isUnclear(e))) {
        const profile = await getProfile().catch(() => null);
        if (profile && getState().auth.token) {
          dispatch(authActions.applyUser(toUser(profile.user)));
          if (getState().auth.kyc === 'full') {return;}
        }
      }
      return rejectWithValue({next: status === 409 ? 'restart' : 'photo', message});
    }
  });

/** Ends onboarding. The server adds the 1,000 welcome Coins. */
export const completeOnboarding = createAsyncThunk<void, void, {state: RootState; dispatch: AppDispatch}>('auth/completeOnboarding', async (_, {dispatch, getState}) => {
  const {name, lang, interests} = getState().auth;
  const res = await authApi.finishOnboardingRemote({name: name.trim(), lang, interests});
  dispatch(authActions.applyUser(toUser(res.user)));
  dispatch(authActions.finishOnboarding());
  await dispatch(syncFromServer());
});

/** Waits for the server, which can refuse a date of birth. It rejects with the server's message. */
export const saveProfileFields = (patch: ProfilePatch) => async (dispatch: AppDispatch): Promise<void> => {
  await authApi.updateProfile(patch);
  // A profile that was asked for before this does not contain it.
  outdate(['profile'], startRead());
  dispatch(authActions.patchProfile(patch));
};
/** Waits for the server, for a step that needs the email there. */
export const saveEmail = createAsyncThunk<void, string, {state: RootState}>('auth/saveEmail', async (email, {dispatch, getState}) => {
  await authApi.updateProfile({email});
  dispatch(authActions.saveDetails({name: getState().auth.name, email}));
});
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
