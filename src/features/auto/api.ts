import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';

/** The server works out the monthly limit itself, so only the user's amount is sent. */
export const mandateIntent = (purpose: string, amount: number) => api.post(endpoints.mandateIntent, {purpose, amount});
