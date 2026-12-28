import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {uid} from '../../utils/format';

export interface LoanOffers {max_amount: number; min_amount: number; initial_amount: number; tenures: number[]; initial_tenure: number; lenders?: {id: string; name: string; rate: number; fee: number}[]}
export interface LoanKfs {lender: string; amount: number; rate: number; tenure: number; emi: number; fee: number; interest: number; total: number}
export interface ApplyBody {type: string; income: number; lender: string; amount: number; tenure: number; employment: string; otp: string}

export const lendingProduct = (type: string) => api.get<{eligible: boolean}>(endpoints.lending(type));
export const lendingOffers = (type: string, income: number) => api.post<LoanOffers>(endpoints.lendingOffers, {type, income});
export const lendingKfs = (b: {type: string; income: number; lender: string; amount: number; tenure: number}) => api.post<LoanKfs>(endpoints.lendingKfs, b);
export const applyForLoan = (b: ApplyBody) => api.post<{id?: string}>(endpoints.lendingApply, {...b, consent: true, request_id: uid('RQ')});
export const requestFunds = (b: {name: string; stage: string; amount: number; pitch: string}) => api.post(endpoints.fundingRequest, b);
