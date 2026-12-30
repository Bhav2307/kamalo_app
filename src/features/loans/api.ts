import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {LoanApplication, LoanApplicationBody, LoanForm} from './types';

export const getLoanForm = () => api.get<LoanForm>(endpoints.loanForm);
export const submitLoan = (b: LoanApplicationBody) => api.post<LoanApplication>(endpoints.loanApplications, b);
/** Newest first. */
export const getMyLoans = () => api.get<LoanApplication[]>(endpoints.loanApplications);
export const getLoanApplication = (id: string) => api.get<LoanApplication>(endpoints.loanApplication(id));
export const requestFunds = (b: {name: string; stage: string; amount: number; pitch: string}) => api.post(endpoints.fundingRequest, b);
