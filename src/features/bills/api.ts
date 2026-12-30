import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export interface ServerBill {bill_id?: string; amount: number; due_in_days: number; customer: string; coins?: number}
interface Plan {code: string; price: number}

let plans: Plan[] | null = null;
const loadPlans = async () => {plans ??= (await api.get<{items: Plan[]}>(endpoints.plans)).items; return plans;};

export const planCode = async (price: number): Promise<string> => {
  try {return (await loadPlans()).find(p => p.price === price)?.code ?? `p${price}`;} catch {return `p${price}`;}
};
export const fetchBill = (billerCode: string, ref: string) => api.get<ServerBill>(endpoints.bills(billerCode, ref));
