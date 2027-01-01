import {KycLevel, Lang} from '../../types/models';

/** The user the server returns when the OTP is verified. */
export interface AuthUser {
  id: string; phone: string; name: string; email: string; onboarded: boolean; lang: Lang; interests: string[];
  prefs: {offers: boolean; coins: boolean; payments: boolean; auto: boolean};
  kyc: KycLevel; panMasked: string; referralCode: string; recentBrands: string[]; testMode: boolean;
  /** Empty when the profile has none. */ gender?: string; /** YYYY-MM-DD, or empty. */ dob?: string;
}
/** What the user can change about themselves. */
export type ProfilePatch = Partial<Record<'name' | 'email' | 'dob' | 'gender', string>>;
export interface LoginResult {token: string; refreshToken: string | null; isNew: boolean; user: AuthUser | null}

export interface AuthState {
  userId: string | null; panMasked: string; referralCode: string; testMode: boolean;
  loggedIn: boolean; onboarded: boolean; token: string | null; refreshToken: string | null; requestId: string | null; phone: string; name: string; email: string;
  kyc: KycLevel; lang: Lang; interests: string[];
  prefs: {offers: boolean; coins: boolean; payments: boolean; auto: boolean};
  /** State saved by an older version of the app has neither. */ gender?: string; dob?: string;
  status: 'idle' | 'loading' | 'error'; error: string | null;
}
/** The one-time fee for full KYC. `due` is false once it is paid, and for users who never have to pay it. */
export interface FullKycFee {amount: number; due: boolean}
/** How the server says a HyperVerge check stands. `pending`: the user has not finished it. `review`: a person at HyperVerge or KAMALO checks it. */
export type HyperKycStatus = 'approved' | 'pending' | 'review' | 'rejected';
/** What the user does after a failed selfie: `photo` sends or takes it again, `aadhaar` offers the Aadhaar step, `restart` goes there at once. */
export interface SelfieFailure {next: 'photo' | 'aadhaar' | 'restart'; message: string}
