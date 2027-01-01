import {ApiError, api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {KamaloPayee, MyVendor, Vendor, VendorInput, VendorKyc} from './types';

interface ServerVendor {id: string; name: string; category?: string; city?: string; state?: string; description?: string; delivery?: boolean; status?: string}
interface ServerMyVendor extends ServerVendor {
  discount_pct?: number; commission_pct?: number; balance?: number; kyc?: string; kyc_note?: string | null;
  settlements?: {id: string; gross: number; commission_pct?: number; commission: number; gst?: number; net: number; status: string; at: string}[];
  withdrawals?: {id: string; amount: number; tds?: number; status: string; utr?: string | null; reason?: string | null; at: string}[];
}

const toVendor = (v: ServerVendor): Vendor => ({
  id: v.id, name: v.name, category: v.category ?? '', city: v.city ?? '', state: v.state ?? '', description: v.description ?? '', delivery: !!v.delivery, paused: v.status === 'paused',
});
const KYC: VendorKyc[] = ['not_started', 'submitted', 'verified', 'rejected'];
const toMyVendor = (v: ServerMyVendor): MyVendor => ({
  ...toVendor(v), commissionPct: v.commission_pct ?? v.discount_pct ?? 0, balance: v.balance ?? 0, kyc: KYC.find(k => k === v.kyc) ?? 'not_started', kycNote: v.kyc_note ?? '',
  // A server that does not send `commission_pct` yet still has the old rules, with the GST on top of the commission.
  settlements: (v.settlements ?? []).map(s => ({id: s.id, gross: s.gross, commission: s.commission, extraGst: s.commission_pct === undefined ? s.gst ?? 0 : null, net: s.net, status: s.status, at: s.at})),
  withdrawals: (v.withdrawals ?? []).map(w => ({id: w.id, amount: w.amount, tds: w.tds ?? 0, status: w.status, utr: w.utr ?? '', reason: w.reason ?? '', at: w.at})),
});

/** Null when the user has no shop yet. */
export const getMyVendor = async (): Promise<MyVendor | null> => {
  try {return toMyVendor(await api.get<ServerMyVendor>(endpoints.myVendor));} catch (e) {
    if (e instanceof ApiError && e.status === 404) {return null;}
    throw e;
  }
};
export const registerVendor = (v: VendorInput) => api.post(endpoints.vendors, v);
/** Called straight from the screen, never through the store, so that the PAN is not kept anywhere. */
export const sendVendorKyc = (k: {pan: string; aadhaar_last4: string; gstin?: string}) => api.post(endpoints.vendorKyc, k);
/** The server knows the lowest amount and the waiting period, and its message says so. It has no way to recognise a repeated request. */
export const withdrawFromVendor = (amount: number) => api.post(endpoints.vendorWithdraw, {amount});
/** The text of the shop's QR code. It never changes. The server refuses it until KYC is approved. */
export const getVendorQr = async (): Promise<{qr: string; active: boolean}> => {
  const res = await api.get<{qr?: string; active?: boolean} | null>(endpoints.vendorQr);
  if (!res?.qr) {throw new Error('Your QR code is not ready yet. Try again.');}
  return {qr: res.qr, active: res.active !== false};
};

/** The server compares the city letter by letter, so it is always written the same way: "new  DELHI" becomes "New Delhi". */
export const cityName = (v: string): string => v.trim().toLowerCase().split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const readVendors = async (city: string, category: string): Promise<Vendor[]> => {
  const res = await api.get<ServerVendor[] | {items?: ServerVendor[]} | null>(endpoints.findVendors(city, category));
  return ((Array.isArray(res) ? res : res?.items) ?? []).map(toVendor);
};
/** The server sends at most 100 shops. Those are also searched here, for a city that was saved with other capitals. */
export const findVendors = async (typed: string, category: string): Promise<Vendor[]> => {
  const city = cityName(typed);
  if (!city) {return readVendors('', category);}
  const [exact, all] = await Promise.all([readVendors(city, category), readVendors('', category)]);
  return [...exact, ...all.filter(v => cityName(v.city) === city && !exact.some(x => x.id === v.id))];
};
export const getVendor = async (id: string): Promise<Vendor> => toVendor(await api.get<ServerVendor>(endpoints.vendor(id)));

/** KAMALO's own QR codes hold a link that ends in /q/ and a token of 22 characters. */
export const isKamaloQr = (text: string): boolean => /^https?:\/\/[^/\s]+\/q\/[\w-]{22}\/?(?:[?#]|$)/i.test(text.trim());
/** The code does not contain the shop's ID. Only the server can read it, so it gets the text as it was scanned. */
export const resolveKamaloQr = async (qr: string): Promise<KamaloPayee> => {
  const p = await api.post<{type?: string; payee_id?: string; name?: string; masked_phone?: string; active?: boolean; amount?: number | null} | null>(endpoints.kamaloQr, {qr});
  if (!p?.payee_id) {throw new Error('This code could not be read. Try again.');}
  return {type: p.type ?? '', id: p.payee_id, name: p.name ?? '', phone: p.masked_phone ?? '', active: p.active !== false, amount: p.amount || null};
};
