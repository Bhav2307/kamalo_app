import {KycLevel, Lang} from '../../types/models';

/** The user the server returns when the OTP is verified. */
export interface AuthUser {
  id: string; phone: string; name: string; email: string; onboarded: boolean; lang: Lang; interests: string[];
  prefs: {offers: boolean; coins: boolean; payments: boolean; auto: boolean};
  kyc: KycLevel; panMasked: string; referralCode: string; recentBrands: string[]; demoState: string | null; failPayments: boolean; testMode: boolean;
}
export interface LoginResult {token: string; refreshToken: string | null; isNew: boolean; user: AuthUser | null}

export interface AuthState {
  userId: string | null; panMasked: string; referralCode: string; testMode: boolean;
  loggedIn: boolean; onboarded: boolean; token: string | null; refreshToken: string | null; requestId: string | null; phone: string; name: string; email: string;
  kyc: KycLevel; pan: string; lang: Lang; interests: string[];
  prefs: {offers: boolean; coins: boolean; payments: boolean; auto: boolean};
  failNext: boolean; status: 'idle' | 'loading' | 'error'; error: string | null;
}
