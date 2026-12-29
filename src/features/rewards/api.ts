import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {uid} from '../../utils/format';
import type {ServerOrder} from '../sync/types';
import type {CoinQuote, CoinTransfer} from './types';

interface GiftCard {id: string; offer_id?: string}
/** The app knows gift cards by a short key ("amz"). The server uses its own id ("amazon"), listed with that key as offer_id. */
const serverBrand = async (brand: string) => {
  const res = await api.get<{items?: GiftCard[]}>(endpoints.giftcards);
  return res.items?.find(g => g.offer_id === brand || g.id === brand)?.id ?? brand;
};
export const redeemVoucher = async (brand: string, value: number) =>
  api.post<{voucher_id: string; order?: ServerOrder}>(endpoints.redeem, {brand: await serverBrand(brand), value, request_id: uid('RQ')});

interface ServerCoinQuote {otp_request_id?: string; otp_sent_to?: string; fee_coins?: number}
/** Makes the server send a one-time code to the recipient. */
export const quoteCoinTransfer = async (phone: string, coins: number): Promise<CoinQuote> => {
  const res = await api.post<ServerCoinQuote | null>(endpoints.coinTransferQuote, {phone, coins});
  if (!res?.otp_request_id) {throw new Error('Could not send the code. Try again.');}
  return {otpRequestId: res.otp_request_id, sentTo: res.otp_sent_to ?? '', feeCoins: typeof res.fee_coins === 'number' ? res.fee_coins : null};
};
export interface CoinTransferInput {phone: string; coins: number; otpRequestId: string; otp: string; /** The same id must be sent again on a retry, so that the server does not send the Coins twice. */ requestId: string}
export const sendCoinTransfer = ({phone, coins, otpRequestId, otp, requestId}: CoinTransferInput) =>
  api.post<unknown>(endpoints.coinTransfers, {phone, coins, otp_request_id: otpRequestId, otp, request_id: requestId});

interface ServerCoinTransfer {id?: string; request_id?: string; direction?: string; coins?: number; name?: string; phone?: string; status?: string; at?: string; created_at?: string}
const SENT = ['out', 'sent', 'send', 'debit'];
const RECEIVED = ['in', 'received', 'receive', 'credit'];
const toCoinTransfer = (x: ServerCoinTransfer, i: number): CoinTransfer => {
  const direction = (x.direction ?? '').toLowerCase();
  const ts = Date.parse(x.at ?? x.created_at ?? '');
  return {
    id: x.id ?? x.request_id ?? String(i), sent: SENT.includes(direction) ? true : RECEIVED.includes(direction) ? false : null,
    coins: Math.abs(Number(x.coins) || 0), who: x.name || x.phone || '', ts: Number.isFinite(ts) ? ts : null, status: x.status ?? '',
  };
};
export const getCoinTransfers = async (): Promise<CoinTransfer[]> => {
  const res = await api.get<ServerCoinTransfer[] | {items?: ServerCoinTransfer[]} | null>(endpoints.coinTransfers);
  return ((Array.isArray(res) ? res : res?.items) ?? []).map(toCoinTransfer);
};
