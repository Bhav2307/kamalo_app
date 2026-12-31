import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {deviceId} from '../../services/deviceId';
import type {CardAction, CardDetails, CardLoad, CardTransaction, DeliveryAddress, PhysicalCard, PrepaidHome, Registration, UpiResult, UpiStatus} from './types';

const time = (at?: string): number | null => {const ts = Date.parse(at ?? ''); return Number.isFinite(ts) ? ts : null;};

interface ServerPhysical {status?: string; order_no?: string | null; tracking_number?: string | null}
const toPhysical = (p: ServerPhysical | null | undefined, fallback: string): PhysicalCard => ({status: p?.status || fallback, ...(p?.order_no ? {orderNo: p.order_no} : {}), ...(p?.tracking_number ? {tracking: p.tracking_number} : {})});
interface ServerHome {registered?: boolean; card?: {status?: string; last4?: string} | null; physical_card?: ServerPhysical | null}
const toHome = (h: ServerHome | null): PrepaidHome => ({registered: !!h?.registered, card: h?.card ? {status: h.card.status ?? '', last4: h.card.last4 ?? ''} : null,
  ...(h?.physical_card === undefined ? {} : {physical: h.physical_card && toPhysical(h.physical_card, 'REQUESTED')})});
export const getPrepaid = async () => toHome(await api.get<ServerHome | null>(endpoints.prepaid));
export const createPrepaidCard = async () => toHome(await api.post<ServerHome | null>(endpoints.prepaidCard));
export const registerPrepaid = (r: Registration) => api.post<unknown>(endpoints.prepaidRegister, {consent: true, ...r});

/** 202 means that Zokudo has not confirmed the order, whatever the body says. The server never sends an order to Zokudo twice. */
export const orderPhysical = async (address: DeliveryAddress): Promise<PhysicalCard> => {
  const {status, data} = await api.postFull<{card_fee?: number | null; physical_card?: ServerPhysical | null} | null>(endpoints.prepaidPhysical, address);
  const card = toPhysical(data?.physical_card, 'REQUESTED');
  return {...card, ...(status === 202 ? {status: 'PENDING'} : {}), ...(data?.card_fee ? {fee: data.card_fee} : {})};
};

interface ServerLoad {load_id?: string; amount?: number; status?: string; at?: string}
export const postLoad = (requestId: string, amount: number) => api.post<ServerLoad | null>(endpoints.prepaidLoad, {request_id: requestId, amount});
export const getLoads = async (): Promise<CardLoad[]> => {
  const res = await api.get<{items?: ServerLoad[]} | null>(endpoints.prepaidLoads);
  return (res?.items ?? []).map((l, i) => ({id: l.load_id ?? String(i), amount: l.amount ?? 0, status: l.status ?? '', ts: time(l.at)}));
};

/** The money on the card, in rupees. */
export const getCardBalance = async (): Promise<number> => {
  const total = (await api.post<{total?: number} | null>(endpoints.prepaidBalance, {device_id: await deviceId()}))?.total;
  if (typeof total !== 'number') {throw new Error('The card balance is not available right now');}
  return total;
};
interface ServerTransaction {ref?: string; type?: string; amount?: number; status?: string; at?: string}
export const TRANSACTIONS_PAGE = 20;
export const getCardTransactions = async (page: number): Promise<CardTransaction[]> => {
  const res = await api.get<ServerTransaction[] | {items?: ServerTransaction[]} | null>(endpoints.prepaidTransactions(page, TRANSACTIONS_PAGE));
  return ((Array.isArray(res) ? res : res?.items) ?? []).map((x, i) => ({id: x.ref ?? `${page}-${i}`, type: x.type ?? '', amount: x.amount ?? 0, status: x.status ?? '', ts: time(x.at)}));
};
/** The link that opens the Zokudo app. It holds a token, so it must not be kept or logged. */
export const launchUpi = async (): Promise<string> => {
  const link = (await api.post<{app_link?: string} | null>(endpoints.prepaidUpiLaunch, {device_id: await deviceId()}))?.app_link ?? '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(link) || /^http:/i.test(link)) {throw new Error('UPI is not available right now. Try again later.');}
  return link;
};
const UPI_STATUS: Record<string, UpiStatus> = {SUCCESS: 'success', FAILED: 'failed', CANCELLED: 'cancelled', PENDING: 'pending'};
/** `requestId` comes from the return link. Without it the server lists older payments too, so it is never left out. */
export const getUpiResult = async (requestId: string): Promise<UpiResult> => {
  const item = (await api.get<{items?: {request_id?: string; status?: string; at?: string}[]} | null>(endpoints.prepaidUpiStatus(requestId)))?.items?.[0];
  // Nothing yet: the server has not heard from Zokudo.
  if (!item) {return {status: 'pending', ts: null};}
  const mine = !item.request_id || item.request_id === requestId;
  return {status: (mine && UPI_STATUS[item.status ?? '']) || 'unknown', ts: mine ? time(item.at) : null};
};
const REASON: Record<CardAction, string> = {lock: 'Locked by the user in the app', unlock: 'Unlocked by the user in the app', block: 'Blocked by the user in the app'};
export const postCardAction = async (action: CardAction) => api.post<unknown>(endpoints.prepaidLock, {device_id: await deviceId(), action, reason: REASON[action]});
/** Called straight from the screen, never through the store, so that the card number and CVV are not kept or logged anywhere. */
export const getCardDetails = async (): Promise<CardDetails> => {
  const d = await api.post<Partial<CardDetails> | null>(endpoints.prepaidDetails, {device_id: await deviceId()});
  if (!d?.number || !d.expiry || !d.cvv) {throw new Error('The card details are not available right now');}
  return {number: d.number, expiry: d.expiry, cvv: d.cvv, type: d.type ?? ''};
};
/** Called straight from the screen, never through the store, so that the PIN is not kept or logged anywhere. */
export const setCardPin = async (pin: string) => api.post<unknown>(endpoints.prepaidPin, {device_id: await deviceId(), pin});
