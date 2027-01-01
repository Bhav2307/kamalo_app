import {ApiError, api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {deletePhoto, shrinkPhoto} from '../../services/image';
import type {HyperKycSession} from '../../services/hyperkyc';
import type {ServerUser} from '../sync/types';
import type {AuthUser, FullKycFee, HyperKycStatus, LoginResult, ProfilePatch} from './types';

/** The Aadhaar check (OTP or DigiLocker) hands this to the selfie step. It is short-lived and need not survive a restart. */
const kycSession: {livenessToken: string | null} = {livenessToken: null};

export const sendOtp = (phone: string) => api.post<{request_id: string; expires_in: number}>(endpoints.otpSend, {phone});
interface ApiUser {
  id?: string; phone?: string; name?: string; email?: string; onboarded?: boolean; lang?: string; interests?: string[];
  prefs?: Partial<AuthUser['prefs']>; kyc?: string; pan_masked?: string; referral_code?: string; recent_brands?: string[];
  test_mode?: boolean; gender?: string | null; dob?: string | null;
}
interface VerifyResult {access_token?: string; refresh_token?: string; token?: string; is_new?: boolean; user?: ApiUser}
const toUser = (u: ApiUser): AuthUser => ({
  id: u.id ?? '', phone: u.phone ?? '', name: u.name ?? '', email: u.email ?? '', onboarded: !!u.onboarded, lang: u.lang === 'hi' ? 'hi' : 'en',
  interests: u.interests ?? [], prefs: {offers: true, coins: true, payments: true, auto: true, ...u.prefs},
  kyc: u.kyc === 'full' || u.kyc === 'min' ? u.kyc : 'none', panMasked: u.pan_masked ?? '', referralCode: u.referral_code ?? '',
  recentBrands: u.recent_brands ?? [], testMode: !!u.test_mode, gender: u.gender ?? '', dob: (u.dob ?? '').slice(0, 10),
});
export const verifyOtp = async (phone: string, code: string, requestId: string | null, referral?: string): Promise<LoginResult> => {
  const res = await api.post<VerifyResult>(endpoints.otpVerify, {phone, otp: code, request_id: requestId, ...(referral ? {referral_code: referral} : {})});
  return {token: res.access_token ?? res.token ?? '', refreshToken: res.refresh_token ?? null, isNew: !!res.is_new, user: res.user ? toUser(res.user) : null};
};
/** `gender` is for a profile without one. */
export const verifyPan = (pan: string, dob: string, gender?: string) => api.post(endpoints.panVerify, {pan: pan.toUpperCase(), dob, ...(gender ? {gender} : {}), consent: true});
/** Called straight from the screen, never through the store, so that the Aadhaar number is not kept or logged anywhere. */
export const sendAadhaarOtp = async (aadhaar: string): Promise<string> => {
  const res = await api.post<{txn_id?: string} | null>(endpoints.aadhaarOtp, {aadhaar, consent: true});
  if (!res?.txn_id) {throw new Error('Could not send the code. Try again.');}
  return res.txn_id;
};
export const verifyAadhaarOtp = async (txnId: string, otp: string) => {
  const res = await api.post<{liveness_token?: string} | null>(endpoints.aadhaarVerify, {txn_id: txnId, otp});
  kycSession.livenessToken = res?.liveness_token ?? null;
};
/** The user signs in to DigiLocker at `url`. `txn_id` is what verify needs afterwards. */
export const startDigilocker = () => api.post<{url?: string; txn_id?: string}>(endpoints.digilockerStart, {consent: true});
export const verifyDigilocker = async (txnId: string) => {
  const res = await api.post<{liveness_token?: string} | null>(endpoints.digilockerVerify, {txn_id: txnId});
  kycSession.livenessToken = res?.liveness_token ?? null;
  return res;
};
/** Null when this server has no fee for full KYC. */
export const getFullKycFee = async (): Promise<FullKycFee | null> => {
  let fee: {amount?: number; due?: boolean} | null | undefined;
  try {fee = (await api.get<{full_kyc_fee?: {amount?: number; due?: boolean} | null} | null>(endpoints.kyc))?.full_kyc_fee;} catch (e) {
    if (e instanceof ApiError && e.status === 404) {return null;}
    throw e;
  }
  if (!fee) {return null;}
  const amount = fee.amount ?? 0;
  if (fee.due && !(amount > 0)) {throw new Error('Verification is not available right now. Try again.');}
  return {amount, due: !!fee.due};
};
/** The server refuses to start full KYC while the fee is not paid. */
export const isKycFeeDue = (e: unknown): boolean => e instanceof ApiError && e.status === 403 && !!(e.data as {fee?: unknown} | null | undefined)?.fee;
/** Null when this server has no HyperVerge check yet. The older Aadhaar steps are used then. `email` is for a profile without one. */
export const startHyperkyc = async (email?: string): Promise<HyperKycSession | null> => {
  let res: {access_token?: string; workflow_id?: string; transaction_id?: string} | null;
  try {res = await api.post(endpoints.hyperkycStart, {consent: true, ...(email ? {email} : {})});} catch (e) {
    if (e instanceof ApiError && e.status === 404) {return null;}
    throw e;
  }
  // The SDK crashes on iOS when one of these is missing.
  if (!res?.access_token || !res.workflow_id || !res.transaction_id) {throw new Error('Verification is not available right now. Try again.');}
  return {accessToken: res.access_token, workflowId: res.workflow_id, transactionId: res.transaction_id};
};
/** The server asks HyperVerge itself. An unknown status counts as a review, so it never unlocks anything. */
export const verifyHyperkyc = async (transactionId: string): Promise<HyperKycStatus> => {
  const res = await api.post<{status?: string} | null>(endpoints.hyperkycVerify, {transaction_id: transactionId});
  const status = res?.status;
  return status === 'approved' || status === 'pending' || status === 'rejected' ? status : 'review';
};
/** Sends a smaller copy of the selfie, and deletes that copy whatever the answer. True when the server then grants full KYC. */
export const sendSelfie = async (photoUri: string): Promise<boolean> => {
  if (!kycSession.livenessToken) {throw new ApiError(409, 'NO_LIVENESS_TOKEN', 'Verify your Aadhaar again to continue.');}
  const uri = await shrinkPhoto(photoUri).catch(() => {throw new Error('Could not prepare the photo. Take it again.');});
  const form = new FormData();
  form.append('liveness_token', kycSession.livenessToken);
  form.append('selfie', {uri, name: 'selfie.jpg', type: 'image/jpeg'});
  try {
    const res = await api.upload<{level?: string} | null>(endpoints.liveness, form);
    kycSession.livenessToken = null;
    return res?.level === 'full';
  } catch (e) {
    // The token works once, and these answers mean it is used up.
    if (e instanceof ApiError && (e.status === 409 || e.status === 503)) {kycSession.livenessToken = null;}
    throw e;
  } finally {deletePhoto(uri);}
};

interface OnboardingResult {user: ServerUser}
export const updateProfile = (patch: ProfilePatch & {lang?: string; prefs?: Partial<AuthUser['prefs']>}) => api.put(endpoints.profile, patch);
export const finishOnboardingRemote = (b: {name: string; lang: string; interests: string[]}) => api.post<OnboardingResult>(endpoints.onboarding, b);
export const logoutRemote = () => api.post(endpoints.logout);
interface Referral {code: string; joined: number; url?: string; share_text?: string; links?: {title: string; url: string}[]}
export const getReferral = () => api.get<Referral>(endpoints.referral);
/** The server's own link. Without one it is made from the configured address. Empty when there is neither. */
export const referralLink = (r: Referral | null, base: string, code: string): string => r?.url || r?.links?.[0]?.url || (base && code ? `${base}/${code}` : '');
