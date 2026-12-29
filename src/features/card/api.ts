import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {deviceId} from '../../services/deviceId';
import type {CardAction, CardLoad, CardTransaction, PrepaidHome, Registration} from './types';

const time = (at?: string): number | null => {const ts = Date.parse(at ?? ''); return Number.isFinite(ts) ? ts : null;};

interface ServerHome {registered?: boolean; card?: {status?: string; last4?: string} | null}
const toHome = (h: ServerHome | null): PrepaidHome => ({registered: !!h?.registered, card: h?.card ? {status: h.card.status ?? '', last4: h.card.last4 ?? ''} : null});
export const getPrepaid = async () => toHome(await api.get<ServerHome | null>(endpoints.prepaid));
export const createPrepaidCard = async () => toHome(await api.post<ServerHome | null>(endpoints.prepaidCard));
export const registerPrepaid = (r: Registration) => api.post<unknown>(endpoints.prepaidRegister, {consent: true, ...r});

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
const REASON: Record<CardAction, string> = {lock: 'Locked by the user in the app', unlock: 'Unlocked by the user in the app', block: 'Blocked by the user in the app'};
export const postCardAction = async (action: CardAction) => api.post<unknown>(endpoints.prepaidLock, {device_id: await deviceId(), action, reason: REASON[action]});
/** Called straight from the screen, never through the store, so that the PIN is not kept or logged anywhere. */
export const setCardPin = async (pin: string) => api.post<unknown>(endpoints.prepaidPin, {device_id: await deviceId(), pin});
