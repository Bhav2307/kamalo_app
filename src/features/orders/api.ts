import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {CheckoutProof, RazorpayOrder} from '../../services/razorpay';
import type {ServerDelivery} from '../address/api';
import {planCode} from '../bills/api';
import type {ServerOrder} from '../sync/types';

export const METHOD_ID: Record<string, string> = {UPI: 'upi', 'KAMALO Wallet': 'wallet', Card: 'card', Netbanking: 'netbanking'};

/** What the checkout asks the server to sell. The server works out the price from this. */
export type Purchase = {purpose: string; [key: string]: unknown};
interface Named {id: string; name?: string; brand?: string}
const catalogCache: Record<string, Named[]> = {};
/** The app knows products and shops by name. The server knows them by id. */
const idByName = async (path: string, name: string): Promise<string> => {
  catalogCache[path] ??= (await api.get<{items: Named[]}>(path)).items;
  return catalogCache[path].find(i => (i.name ?? i.brand) === name)?.id ?? name;
};

const resolve = async (p: Purchase): Promise<Record<string, unknown>> => {
  const {productName, merchantName, planPrice, ...rest} = p;
  if (typeof planPrice === 'number') {return {...rest, plan: await planCode(planPrice)};}
  if (typeof productName === 'string') {return {...rest, product: await idByName(endpoints.products, productName)};}
  if (typeof merchantName === 'string') {return {...rest, merchant: await idByName(endpoints.catalogMerchants, merchantName)};}
  return rest;
};

export interface Quote {
  title?: string; /** What a shop's bill was before `instant_discount`. Other payments have neither. */ bill?: number; instant_discount?: number;
  amount: number; platform_fee?: number; fee_gst?: number; total: number; coins_to_earn?: number;
  coin_offer?: {coins: number; discount: number} | null; methods?: {id: string; label: string}[];
  wallet?: {active: boolean; balance: number};
  /** A discount won on the wheel of a product launch. `amount` is the price after it. */ launch?: {id: string; percent: number; discount: number} | null;
  /** Products only. False for one that is not sent by post. */ needs_address?: boolean; /** Without an id it comes from the last order and is not in the address book. */ saved_address?: ServerDelivery | null;
}
export interface Intent {
  intent_id: string; amount?: number; payable?: number; platform_fee?: number; fee_gst?: number; total?: number; coins_used?: number; coins_to_earn?: number;
  /** Present when the money is collected through Razorpay checkout. A wallet payment has none. */
  razorpay?: RazorpayOrder | null;
}
export interface Confirmed {status?: string; /** Recharges, bills and travel only. */ provider_status?: string | null; /** Travel only. */ travel_id?: string; travel_status?: string; pnr?: string | null; order?: ServerOrder; coins_credited?: number; coins_used?: number; balance?: number; /** The scratch card this payment earned. */ hunt_card?: string | null}

/** The price with the platform fee and GST. Saves nothing on the server. */
export const getQuote = async (purchase: Purchase) => api.post<Quote>(endpoints.paymentQuote, await resolve(purchase));

/** The same requestId returns the same payment, so a repeated tap never starts a second one. `name` is the user's, unless the purchase has its own. */
export const createIntent = async (purchase: Purchase, method: string, useCoins: boolean, requestId: string, name: string) =>
  api.post<Intent>(endpoints.paymentIntent, {...(name.trim() ? {name: name.trim()} : {}), ...(await resolve(purchase)), method: METHOD_ID[method] ?? 'upi', use_coins: useCoins, request_id: requestId});

/** The server books the trip while it confirms the payment. */
const TRAVEL_CONFIRM_MS = 60000;
/** Safe to call twice: the second call returns the first result. */
export const confirmPayment = (intentId: string, proof?: CheckoutProof, travel = false) =>
  api.post<Confirmed>(endpoints.paymentConfirm, {intent_id: intentId, ...(proof ? {razorpay_payment_id: proof.razorpay_payment_id, razorpay_signature: proof.razorpay_signature} : {})}, travel ? TRAVEL_CONFIRM_MS : undefined);
