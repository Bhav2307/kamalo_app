import type {RootState} from '../../app/store';


export const selectAuth = (s: RootState) => s.auth;
export const selectLang = (s: RootState) => s.auth.lang;
export const selectKyc = (s: RootState) => s.auth.kyc;
