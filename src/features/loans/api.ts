import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {LoanApplication, LoanApplicationBody, LoanForm, LoanOffer} from './types';

export const getLoanForm = () => api.get<LoanForm>(endpoints.loanForm);
export const submitLoan = (b: LoanApplicationBody) => api.post<LoanApplication>(endpoints.loanApplications, b);
/** Newest first. */
export const getMyLoans = () => api.get<LoanApplication[]>(endpoints.loanApplications);
export const getLoanApplication = (id: string) => api.get<LoanApplication>(endpoints.loanApplication(id));
export const getLoanOffers = () => api.get<LoanOffer[]>(endpoints.loanOffers);
/** Rejects with 409 when the offer has ended. */
export const getLoanOffer = (id: string) => api.get<LoanOffer>(endpoints.loanOffer(id));
/** Counts the tap for the lender. Nothing depends on the answer. */
export const tapLoanOffer = (id: string) => {api.post(endpoints.loanOfferTap(id)).catch(() => {});};
export const requestFunds = (b: {name: string; stage: string; amount: number; pitch: string}) => api.post(endpoints.fundingRequest, b);
