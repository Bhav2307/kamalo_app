import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {Address, AddressInput, CoinOrder, GoldCoin, GoldHome, Metal, OpenCoinOrder, OpenTrade, Price, Rates, Side, Trade} from './types';

/** The server asks Augmont during these calls, which can take longer than an ordinary one. */
const PARTNER_TIMEOUT_MS = 30000;
export const GOLD_PAGE = 20;

const time = (at?: string): number | null => {const ts = Date.parse(at ?? ''); return Number.isFinite(ts) ? ts : null;};
const toMetal = (m?: string): Metal => (m === 'silver' ? 'silver' : 'gold');
type List<T> = T[] | {items?: T[]} | null;
const rows = <T>(l: List<T>): T[] => (Array.isArray(l) ? l : l?.items) ?? [];

interface ServerHome {registered?: boolean; kyc_status?: string; gold_grams?: number; silver_grams?: number}
export const getGoldHome = async (): Promise<GoldHome> => {
  const h = await api.get<ServerHome | null>(endpoints.gold);
  return {registered: !!h?.registered, kycStatus: h?.kyc_status ?? '', gold: h?.gold_grams ?? 0, silver: h?.silver_grams ?? 0};
};
export const registerGold = (input: {pincode: string; email?: string}) => api.post<unknown>(endpoints.goldRegister, {consent: true, ...input}, PARTNER_TIMEOUT_MS);
/** For a user who verified the PAN after opening the gold account. */
export const sendGoldKyc = () => api.post<unknown>(endpoints.goldKyc, undefined, PARTNER_TIMEOUT_MS);

/**
 * A price lives for about 4.5 minutes. The clock of the phone can be wrong, so the time left is kept within these limits:
 * otherwise a new price would look expired at once, or an old one would stay for hours. The server has the last word.
 */
const MIN_LIFE_MS = 30000;
const MAX_LIFE_MS = 300000;
const localEnd = (validTill: number, now = Date.now()) => now + Math.min(MAX_LIFE_MS, Math.max(MIN_LIFE_MS, validTill - now));

interface ServerPrice {buy?: number; buy_with_gst?: number; buy_gst?: number; sell?: number}
interface ServerRates {block_id?: string; valid_till?: string; gold?: ServerPrice; silver?: ServerPrice}
const toPrice = (p?: ServerPrice): Price | null =>
  p && [p.buy, p.buy_with_gst, p.sell].every(n => typeof n === 'number' && n > 0)
    ? {buy: p.buy!, buyWithGst: p.buy_with_gst!, buyGst: p.buy_gst ?? 0, sell: p.sell!} : null;
export const getRates = async (): Promise<Rates> => {
  const r = await api.get<ServerRates | null>(endpoints.goldRates);
  const [validTill, gold, silver] = [time(r?.valid_till), toPrice(r?.gold), toPrice(r?.silver)];
  // A price with a part missing must never be shown as ₹0.
  if (!r?.block_id || validTill === null || !gold || !silver) {throw new Error('The price is not available right now');}
  return {blockId: r.block_id, validTill: localEnd(validTill), gold, silver};
};

export interface ServerTrade {trade_id?: string; side?: string; metal?: string; grams?: number; amount?: number; rate?: number; status?: string; at?: string}
export const toTrade = (t: ServerTrade): Trade => ({
  id: t.trade_id ?? '', side: (t.side === 'sell' ? 'sell' : 'buy') as Side, metal: toMetal(t.metal), grams: t.grams ?? 0, amount: t.amount ?? 0, rate: t.rate ?? 0,
  status: t.status ?? '', ts: time(t.at),
});
export const postTrade = (t: OpenTrade) => api.post<ServerTrade | null>(t.side === 'buy' ? endpoints.goldBuy : endpoints.goldSell, {
  request_id: t.requestId, metal: t.metal, block_id: t.blockId, ...(t.side === 'buy' ? {amount: t.amount} : {grams: t.grams}),
}, PARTNER_TIMEOUT_MS);
export const getTrades = async (page: number) => rows(await api.get<List<ServerTrade>>(endpoints.goldTrades(page, GOLD_PAGE))).map(toTrade);
/** Opening a PENDING trade makes the server ask Augmont for its result. */
export const fetchTrade = (id: string) => api.get<ServerTrade | null>(endpoints.goldTrade(id), PARTNER_TIMEOUT_MS);
/** Data only. Its fields are not settled yet: in test mode it is a placeholder. */
export const getTradeInvoice = (id: string) => api.get<Record<string, unknown> | null>(endpoints.goldTradeInvoice(id));

interface ServerCoin {sku?: string; name?: string; metal?: string; grams?: number; purity?: string | number; price?: number; image?: string | null}
const toCoin = (c: ServerCoin): GoldCoin => ({
  sku: c.sku ?? '', name: c.name ?? '', metal: toMetal(c.metal), grams: c.grams ?? 0, purity: String(c.purity ?? ''), price: c.price ?? 0, image: c.image ?? null,
});
export const getCoins = async () => rows(await api.get<List<ServerCoin>>(endpoints.goldCoins)).map(toCoin);

interface ServerAddress {id?: string; name?: string; phone?: string; address?: string; pincode?: string | number}
const toAddress = (a: ServerAddress) => ({name: a.name ?? '', phone: a.phone ?? '', address: a.address ?? '', pincode: String(a.pincode ?? '')});
export const getAddresses = async (): Promise<Address[]> =>
  rows(await api.get<List<ServerAddress>>(endpoints.goldAddresses)).filter(a => a.id).map(a => ({id: a.id!, ...toAddress(a)}));
export const addAddress = async (input: AddressInput): Promise<string> => {
  const id = (await api.post<ServerAddress | null>(endpoints.goldAddresses, input))?.id;
  if (!id) {throw new Error('The address could not be saved');}
  return id;
};
export const deleteAddress = (id: string) => api.del<unknown>(endpoints.goldAddress(id));

export interface ServerCoinOrder {
  order_id?: string; status?: string; items?: (ServerCoin & {quantity?: number})[]; gold_grams?: number; silver_grams?: number; charges?: number;
  address?: ServerAddress | null; courier?: string | null; tracking_number?: string | null; at?: string;
}
export const toCoinOrder = (o: ServerCoinOrder): CoinOrder => ({
  id: o.order_id ?? '', status: o.status ?? '', items: (o.items ?? []).map(i => ({...toCoin(i), quantity: i.quantity ?? 1})),
  gold: o.gold_grams ?? 0, silver: o.silver_grams ?? 0, charges: o.charges ?? 0, address: o.address ? toAddress(o.address) : null,
  courier: o.courier ?? null, tracking: o.tracking_number ?? null, ts: time(o.at),
});
export const postCoinOrder = (o: OpenCoinOrder) =>
  api.post<ServerCoinOrder | null>(endpoints.goldCoinOrders, {request_id: o.requestId, address_id: o.addressId, items: o.items}, PARTNER_TIMEOUT_MS);
export const getCoinOrders = async (page: number) => rows(await api.get<List<ServerCoinOrder>>(endpoints.goldCoinOrderList(page, GOLD_PAGE))).map(toCoinOrder);
export const fetchCoinOrder = (id: string) => api.get<ServerCoinOrder | null>(endpoints.goldCoinOrder(id), PARTNER_TIMEOUT_MS);
export const getCoinOrderInvoice = (id: string) => api.get<Record<string, unknown> | null>(endpoints.goldCoinOrderInvoice(id));
