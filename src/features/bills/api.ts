import {api, ApiError} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {BILL_PHOTO, deletePhoto, shrinkPhoto} from '../../services/image';
import type {PickedFile} from '../../services/pickFile';
import {messages} from '../../utils/validators';

export interface ServerBill {bill_id?: string; amount: number; due_in_days: number; customer: string; coins?: number}
/** `ref` is the customer number that the server read from the bill. */
export interface ScannedBill extends ServerBill {ref: string}
interface Plan {code: string; price: number}

let plans: Plan[] | null = null;
const loadPlans = async () => {plans ??= (await api.get<{items: Plan[]}>(endpoints.plans)).items; return plans;};

export const planCode = async (price: number): Promise<string> => {
  try {return (await loadPlans()).find(p => p.price === price)?.code ?? `p${price}`;} catch {return `p${price}`;}
};
export const fetchBill = (billerCode: string, ref: string) => api.get<ServerBill>(endpoints.bills(billerCode, ref));

/** The server refuses larger files. A photo is made smaller first, but a PDF is sent as it is. */
const MAX_PDF_BYTES = 5 * 1024 * 1024;
const scanMessage = (status: number, kind: PickedFile['kind']): string | null => {
  switch (status) {
    case 404: return messages.scanBiller;
    case 413: return messages.scanTooLarge;
    case 422: return kind === 'pdf' ? messages.scanPdf : messages.scanPhoto;
    case 429: return messages.scanLimit;
    case 503: return messages.scanDown;
    default: return null;
  }
};
/**
 * Android can pick a connection that the server has closed, and it cannot send a file a second time by itself ("Stream Closed").
 * Several such connections can be waiting. An ordinary request clears them all, because Android repeats that one itself.
 * So a scan that got no answer is sent once more after such a request. That is safe, because a scan only reads the bill.
 */
const uploadBill = async (form: FormData): Promise<ScannedBill | null> => {
  const send = () => api.upload<ScannedBill | null>(endpoints.billScan, form);
  try {return await send();} catch (e) {
    if (!(e instanceof ApiError && e.code === 'NETWORK')) {throw e;}
    await api.get(endpoints.billers);
    return send();
  }
};
/** Sends a photo or PDF of a bill. The smaller copy of a photo is deleted whatever the answer; the caller's file is not touched. */
export const scanBill = async (billerCode: string, file: PickedFile): Promise<ScannedBill> => {
  const pdf = file.kind === 'pdf';
  if (pdf && (file.size ?? 0) > MAX_PDF_BYTES) {throw new Error(messages.scanTooLarge);}
  const uri = pdf ? file.uri : await shrinkPhoto(file.uri, BILL_PHOTO).catch(() => {throw new Error(messages.scanBadPhoto);});
  const form = new FormData();
  form.append('biller', billerCode);
  form.append('bill', pdf ? {uri, name: 'bill.pdf', type: 'application/pdf'} : {uri, name: 'bill.jpg', type: 'image/jpeg'});
  try {
    const bill = await uploadBill(form);
    if (!bill?.ref) {throw new Error(pdf ? messages.scanPdf : messages.scanPhoto);}
    return bill;
  } catch (e) {
    const text = e instanceof ApiError ? scanMessage(e.status, file.kind) : null;
    throw text ? new Error(text) : e;
  } finally {if (!pdf) {deletePhoto(uri);}}
};
