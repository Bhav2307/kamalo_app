import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export interface Payee {pa: string; pn: string; mc?: string; amount?: number; amount_locked?: boolean; note?: string; verified?: boolean; is_merchant?: boolean}
/** Reads a scanned code on the server. Returns null when the server cannot read it, so the caller can fall back to its own reading. */
export const resolveQr = async (qr: string): Promise<Payee | null> => {
  try {const p = await api.post<Payee>(endpoints.qrResolve, {qr: qr.slice(0, 500)}); return p?.pa ? p : null;} catch {return null;}
};
export const resolveVpa = async (vpa: string): Promise<Payee | null> => {
  try {const p = await api.post<Payee>(endpoints.vpaResolve, {vpa}); return p?.pa ? p : null;} catch {return null;}
};
export const recentPayees = async (): Promise<Payee[]> => {
  try {const p = await api.get<Payee[]>(endpoints.recentPayees); return Array.isArray(p) ? p : [];} catch {return [];}
};
