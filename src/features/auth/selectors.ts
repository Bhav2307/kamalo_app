import type {RootState} from '../../app/store';
import {env} from '../../services/env';

/** Test buttons are for the demo, development builds and accounts the server marks as test accounts. Real users never see them. */
export const selectTestTools = (s: RootState) => env.useMock || __DEV__ || s.auth.testMode;

export const selectAuth = (s: RootState) => s.auth;
export const selectLang = (s: RootState) => s.auth.lang;
export const selectKyc = (s: RootState) => s.auth.kyc;
