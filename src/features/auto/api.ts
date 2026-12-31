import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {CheckoutProof, RazorpayMandate} from '../../services/razorpay';
import type {ServerMandate} from '../sync/types';
import type {MandateTerms} from './types';

export const mandateIntent = ({method, amount, max, biller, ref}: MandateTerms) =>
  api.post<Partial<ServerMandate>>(endpoints.mandateIntent, {method, biller, ref, amount, max_amount: max});
/** With `razorpay` the user still has to approve it in their UPI app. A wallet is debited on the user's consent alone. */
export const approveMandate = (id: string, consent: boolean) =>
  api.post<ServerMandate & {razorpay?: RazorpayMandate | null}>(endpoints.mandateApprove(id), consent ? {consent: true} : {});
export const confirmUpi = (id: string, proof: CheckoutProof) =>
  api.post(endpoints.mandateConfirm(id), {razorpay_payment_id: proof.razorpay_payment_id, razorpay_signature: proof.razorpay_signature});
/** Unlike the list, this also finds a mandate that waits for approval. */
export const getMandate = (id: string) => api.get<ServerMandate>(endpoints.mandate(id));
export const setMandateOn = (id: string, on: boolean) => api.put<ServerMandate>(endpoints.mandate(id), {on});
export const cancelMandate = (id: string) => api.del(endpoints.mandate(id));
export const testAlert = (id: string) => api.post(endpoints.mandateTestAlert(id));
export const testRun = (id: string) => api.post(endpoints.mandateTestRun(id));
