import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export const issueCard = () => api.post<{number: string; cvv: string; expiry: string}>(endpoints.cards, {type: 'VIRTUAL', network: 'RUPAY'});
