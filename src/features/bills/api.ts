import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export interface ServerBill {bill_id?: string; amount: number; due_in_days: number; customer: string; coins?: number}
interface Biller {code: string; name: string; category: string}
interface Plan {code: string; price: number}

let billers: Biller[] | null = null;
let plans: Plan[] | null = null;
const loadBillers = async () => {billers ??= (await api.get<{billers: Biller[]}>(endpoints.billers)).billers; return billers;};
const loadPlans = async () => {plans ??= (await api.get<{items: Plan[]}>(endpoints.plans)).items; return plans;};

/** The app lists billers by name. The server wants the biller code. The name is sent as it is when the server does not know it. */
export const billerCode = async (name: string): Promise<string> => {
  try {return (await loadBillers()).find(b => b.name === name)?.code ?? name;} catch {return name;}
};
export const planCode = async (price: number): Promise<string> => {
  try {return (await loadPlans()).find(p => p.price === price)?.code ?? `p${price}`;} catch {return `p${price}`;}
};
export const fetchBill = async (biller: string, ref: string) => api.get<ServerBill>(endpoints.bills(await billerCode(biller), ref));
