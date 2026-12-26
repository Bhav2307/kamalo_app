import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export const createTicket = (category: string) => api.post<{ticket_id: string}>(endpoints.tickets, {category});
