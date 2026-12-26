import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export const createIntent = (body: {amount: number; method: string; coins_used: number; purpose: string}) =>
  api.post<{intent_id: string}>(endpoints.paymentIntent, body);
export const confirmPayment = (body: {intent_id: string; coins: number; outcome: string}) => api.post(endpoints.paymentConfirm, body);
