import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

/** Values the Aadhaar and selfie steps pass to each other. They are short-lived and need not survive a restart. */
const kycSession: {txnId: string | null; livenessToken: string | null} = {txnId: null, livenessToken: null};

export const sendOtp = (phone: string) => api.post<{request_id: string; expires_in: number}>(endpoints.otpSend, {phone});
interface VerifyResult {access_token?: string; refresh_token?: string; token?: string}
export const verifyOtp = async (phone: string, code: string, requestId: string | null) => {
  const res = await api.post<VerifyResult>(endpoints.otpVerify, {phone, otp: code, request_id: requestId});
  return {token: res.access_token ?? res.token ?? '', refreshToken: res.refresh_token ?? null};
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
