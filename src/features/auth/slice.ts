import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {Lang} from '../../types/models';
import {confirmOtp, requestOtp, submitPan, submitSelfie} from './thunks';
import {AuthState} from './types';

export const initialAuth: AuthState = {
  loggedIn: false, onboarded: false, token: null, refreshToken: null, requestId: null, phone: '', name: '', email: '', kyc: 'none', pan: '', lang: 'en', interests: [],
  prefs: {offers: true, coins: true, payments: true, auto: true}, failNext: false, status: 'idle', error: null,
};

const slice = createSlice({
  name: 'auth',
  initialState: initialAuth,
  reducers: {
    saveProfile: (s, a: PayloadAction<{name: string; lang: Lang}>) => {s.name = a.payload.name.trim(); s.lang = a.payload.lang;},
    saveDetails: (s, a: PayloadAction<{name: string; email: string}>) => {s.name = a.payload.name.trim() || s.name; s.email = a.payload.email.trim();},
    setInterests: (s, a: PayloadAction<string[]>) => {s.interests = a.payload;},
    setLang: (s, a: PayloadAction<Lang>) => {s.lang = a.payload;},
    togglePref: (s, a: PayloadAction<keyof AuthState['prefs']>) => {s.prefs[a.payload] = !s.prefs[a.payload];},
    toggleFail: s => {s.failNext = !s.failNext;},
    finishOnboarding: s => {s.onboarded = true; s.loggedIn = true;},
    logout: s => {s.loggedIn = false; s.token = null; s.refreshToken = null; s.requestId = null;},
    setTokens: (s, a: PayloadAction<{accessToken: string; refreshToken: string}>) => {s.token = a.payload.accessToken; s.refreshToken = a.payload.refreshToken;},
  },
  extraReducers: b => {
    b.addCase(requestOtp.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(requestOtp.fulfilled, (s, a) => {s.status = 'idle'; s.phone = a.payload.phone; s.requestId = a.payload.requestId;});
    b.addCase(requestOtp.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not send the code';});
    b.addCase(confirmOtp.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(confirmOtp.fulfilled, (s, a) => {s.status = 'idle'; s.loggedIn = true; s.token = a.payload.token; s.refreshToken = a.payload.refreshToken; s.requestId = null;});
    b.addCase(confirmOtp.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not check the code';});
    b.addCase(submitPan.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(submitPan.fulfilled, (s, a) => {s.status = 'idle'; s.pan = a.payload; s.kyc = 'min';});
    b.addCase(submitPan.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not check the PAN';});
    b.addCase(submitSelfie.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(submitSelfie.fulfilled, s => {s.status = 'idle'; s.kyc = 'full';});
    b.addCase(submitSelfie.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Selfie check failed';});
  },
});
export const authActions = slice.actions;
export default slice.reducer;
