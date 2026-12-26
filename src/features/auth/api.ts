import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export const sendOtp = (phone: string) => api.post<{request_id: string; expires_in: number}>(endpoints.otpSend, {phone});
export const verifyOtp = (phone: string, code: string) => api.post<{token: string}>(endpoints.otpVerify, {phone, code});
export const verifyPan = (pan: string) => api.post(endpoints.panVerify, {pan});
export const aadhaarOtp = (last4: string) => api.post(endpoints.aadhaarOtp, {aadhaar: `XXXXXXXX${last4}`});
export const liveness = () => api.post(endpoints.liveness, {frames: 24});
