import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {ServerMandate} from '../sync/types';

export const mandateIntent = (purpose: string, amount: number) => api.post<Partial<ServerMandate>>(endpoints.mandateIntent, {purpose, amount});
export const approveMandate = (id: string) => api.post<ServerMandate>(endpoints.mandateApprove(id));
export const setMandateOn = (id: string, on: boolean) => api.put<ServerMandate>(endpoints.mandate(id), {on});
export const cancelMandate = (id: string) => api.del(endpoints.mandate(id));
export const sendMandateAlert = (id: string) => api.post(endpoints.mandateTestAlert(id));
