import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export const createTicket = (category: string, orderId: string, desc: string) =>
  api.post<{id?: string; ticket_id?: string}>(endpoints.tickets, {category, order_id: orderId, desc});
