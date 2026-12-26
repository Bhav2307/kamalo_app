import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

export const lendingProduct = (type: string) => api.get<{eligible: boolean}>(endpoints.lending(type));
