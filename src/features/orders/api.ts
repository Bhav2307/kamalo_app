import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {uid} from '../../utils/format';
import {billerCode, planCode} from '../bills/api';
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
  const {productName, merchantName, operatorName, planPrice, ...rest} = p;
  if (typeof operatorName === 'string' && typeof planPrice === 'number') {return {...rest, operator: await billerCode(operatorName), plan: await planCode(planPrice)};}
  if (typeof productName === 'string') {return {...rest, product: await idByName(endpoints.products, productName)};}
  if (typeof merchantName === 'string') {return {...rest, merchant: await idByName(endpoints.catalogMerchants, merchantName)};}
  return rest;
};

export interface Intent {intent_id: string; payable?: number; coins_used?: number; coins_to_earn?: number}
export interface Confirmed {status?: string; order?: ServerOrder; coins_credited?: number; coins_used?: number; balance?: number}

export const createIntent = async (purchase: Purchase, method: string, useCoins: boolean) =>
  api.post<Intent>(endpoints.paymentIntent, {...(await resolve(purchase)), method: METHOD_ID[method] ?? 'upi', use_coins: useCoins, request_id: uid('RQ')});

export const confirmPayment = (intentId: string) => api.post<Confirmed>(endpoints.paymentConfirm, {intent_id: intentId});
