import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {Lang} from '../../types/models';
import {confirmOtp, requestOtp, submitPan, submitSelfie} from './thunks';
import {AuthState, AuthUser, ProfilePatch} from './types';

export const initialAuth: AuthState = {
  userId: null, panMasked: '', referralCode: '', testMode: false,
  loggedIn: false, onboarded: false, token: null, refreshToken: null, requestId: null, phone: '', name: '', email: '', kyc: 'none', lang: 'en', interests: [],
  prefs: {offers: true, coins: true, payments: true, auto: true}, gender: '', dob: '', status: 'idle', error: null,
};

const slice = createSlice({
  name: 'auth',
  initialState: initialAuth,
  reducers: {
    saveProfile: (s, a: PayloadAction<{name: string; lang: Lang}>) => {s.name = a.payload.name.trim(); s.lang = a.payload.lang;},
    saveDetails: (s, a: PayloadAction<{name: string; email: string}>) => {s.name = a.payload.name.trim() || s.name; s.email = a.payload.email.trim();},
    patchProfile: (s, a: PayloadAction<ProfilePatch>) => {Object.assign(s, a.payload);},
    setInterests: (s, a: PayloadAction<string[]>) => {s.interests = a.payload;},
    setLang: (s, a: PayloadAction<Lang>) => {s.lang = a.payload;},
    togglePref: (s, a: PayloadAction<keyof AuthState['prefs']>) => {s.prefs[a.payload] = !s.prefs[a.payload];},
    finishOnboarding: s => {s.onboarded = true; s.loggedIn = true;},
    logout: s => {s.loggedIn = false; s.userId = null; s.token = null; s.refreshToken = null; s.requestId = null;},
    /** Copies the server's view of the user into the slice. The tokens and the current login flow are left alone. */
    applyUser: (s, a: PayloadAction<AuthUser>) => {
      const u = a.payload;
      s.userId = u.id; s.phone = u.phone || s.phone; s.name = u.name; s.email = u.email; s.onboarded = u.onboarded; s.lang = u.lang; s.interests = u.interests;
      s.prefs = u.prefs; s.kyc = u.kyc; s.panMasked = u.panMasked; s.referralCode = u.referralCode; s.testMode = u.testMode; s.gender = u.gender; s.dob = u.dob;
    },
    setTokens: (s, a: PayloadAction<{accessToken: string; refreshToken: string}>) => {s.token = a.payload.accessToken; s.refreshToken = a.payload.refreshToken;},
  },
  extraReducers: b => {
    b.addCase(requestOtp.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(requestOtp.fulfilled, (s, a) => {s.status = 'idle'; s.phone = a.payload.phone; s.requestId = a.payload.requestId;});
    b.addCase(requestOtp.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not send the code';});
    b.addCase(confirmOtp.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(confirmOtp.fulfilled, (s, a) => {s.status = 'idle'; 
      const {user, token, refreshToken} = a.payload;
      s.loggedIn = true; s.token = token; s.refreshToken = refreshToken; s.requestId = null;
      if (!user) {return;}
      s.userId = user.id; s.phone = user.phone || s.phone; s.name = user.name; s.email = user.email; s.onboarded = user.onboarded; s.lang = user.lang;
      s.interests = user.interests; s.prefs = user.prefs; s.kyc = user.kyc; s.panMasked = user.panMasked; s.referralCode = user.referralCode;
      s.testMode = user.testMode; s.gender = user.gender; s.dob = user.dob;
    });
    b.addCase(confirmOtp.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not check the code';});
    b.addCase(submitPan.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(submitPan.fulfilled, (s, a) => {s.status = 'idle'; s.panMasked = `${a.payload.slice(0, 2)}•••••${a.payload.slice(-3)}`; s.kyc = 'min';});
    b.addCase(submitPan.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not check the PAN';});
    b.addCase(submitSelfie.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(submitSelfie.fulfilled, s => {s.status = 'idle'; s.kyc = 'full';});
    b.addCase(submitSelfie.rejected, (s, a) => {s.status = 'error'; s.error = a.payload?.message ?? 'Selfie check failed';});
  },
});
export const authActions = slice.actions;
export default slice.reducer;
