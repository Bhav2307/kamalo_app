import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {ServerUser} from '../sync/types';
import type {AuthUser, LoginResult} from './types';

/** Values the Aadhaar and selfie steps pass to each other. They are short-lived and need not survive a restart. */
const kycSession: {txnId: string | null; livenessToken: string | null} = {txnId: null, livenessToken: null};

export const sendOtp = (phone: string) => api.post<{request_id: string; expires_in: number}>(endpoints.otpSend, {phone});
interface ApiUser {
  id?: string; phone?: string; name?: string; email?: string; onboarded?: boolean; lang?: string; interests?: string[];
  prefs?: Partial<AuthUser['prefs']>; kyc?: string; pan_masked?: string; referral_code?: string; recent_brands?: string[];
  demo_state?: string; fail_payments?: boolean; test_mode?: boolean;
}
interface VerifyResult {access_token?: string; refresh_token?: string; token?: string; is_new?: boolean; user?: ApiUser}
const toUser = (u: ApiUser): AuthUser => ({
  id: u.id ?? '', phone: u.phone ?? '', name: u.name ?? '', email: u.email ?? '', onboarded: !!u.onboarded, lang: u.lang === 'hi' ? 'hi' : 'en',
  interests: u.interests ?? [], prefs: {offers: true, coins: true, payments: true, auto: true, ...u.prefs},
  kyc: u.kyc === 'full' || u.kyc === 'min' ? u.kyc : 'none', panMasked: u.pan_masked ?? '', referralCode: u.referral_code ?? '',
  recentBrands: u.recent_brands ?? [], demoState: u.demo_state ?? null, failPayments: !!u.fail_payments, testMode: !!u.test_mode,
});
export const verifyOtp = async (phone: string, code: string, requestId: string | null): Promise<LoginResult> => {
  const res = await api.post<VerifyResult>(endpoints.otpVerify, {phone, otp: code, request_id: requestId});
  return {token: res.access_token ?? res.token ?? '', refreshToken: res.refresh_token ?? null, isNew: !!res.is_new, user: res.user ? toUser(res.user) : null};
};
export const verifyPan = (pan: string, dob: string) => api.post(endpoints.panVerify, {pan, dob});
/** Needs the full 12 digits. The server keeps only the last 4. */
export const aadhaarOtp = async (aadhaar: string) => {
  const res = await api.post<{txn_id?: string}>(endpoints.aadhaarOtp, {aadhaar, consent: true});
  kycSession.txnId = res.txn_id ?? null;
  return res;
};
export const aadhaarVerify = async (otp: string) => {
  const res = await api.post<{liveness_token?: string}>(endpoints.aadhaarVerify, {txn_id: kycSession.txnId, otp});
  kycSession.livenessToken = res.liveness_token ?? null;
  return res;
};
export const liveness = () => api.post(endpoints.liveness, {liveness_token: kycSession.livenessToken, frames: 24});

interface OnboardingResult {user: ServerUser}
export const updateProfile = (patch: {name?: string; email?: string; lang?: string; prefs?: Partial<AuthUser['prefs']>}) => api.put(endpoints.profile, patch);
export const finishOnboardingRemote = (b: {name: string; lang: string; interests: string[]}) => api.post<OnboardingResult>(endpoints.onboarding, b);
export const logoutRemote = () => api.post(endpoints.logout);
export const getReferral = () => api.get<{code: string; joined: number; links: {title: string; url: string}[]}>(endpoints.referral);
