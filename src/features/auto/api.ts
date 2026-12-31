import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {ServerMandate} from '../sync/types';
import type {MandateTerms} from './types';

/** A bill is named by its biller and customer number. Anything else has only a purpose, which the server takes for UPI on a test server. */
export const mandateIntent = ({method, amount, max, purpose, biller, ref}: MandateTerms) =>
  api.post<Partial<ServerMandate>>(endpoints.mandateIntent, {method, ...(biller ? {biller, ref} : {purpose}), amount, max_amount: max});
/** A wallet is debited on the user's consent alone. UPI is approved in the UPI app, which the test server stands in for. */
export const approveMandate = (id: string, consent: boolean) => api.post<ServerMandate>(endpoints.mandateApprove(id), consent ? {consent: true} : {});
export const setMandateOn = (id: string, on: boolean) => api.put<ServerMandate>(endpoints.mandate(id), {on});
export const cancelMandate = (id: string) => api.del(endpoints.mandate(id));
export const testAlert = (id: string) => api.post(endpoints.mandateTestAlert(id));
export const testRun = (id: string) => api.post(endpoints.mandateTestRun(id));
