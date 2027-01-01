import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {LoanApplication, LoanApplicationBody, LoanForm, LoanLender, LoanOffer} from './types';

export const getLoanForm = () => api.get<LoanForm>(endpoints.loanForm);
export const submitLoan = (b: LoanApplicationBody) => api.post<LoanApplication>(endpoints.loanApplications, b);
/** Newest first. */
export const getMyLoans = () => api.get<LoanApplication[]>(endpoints.loanApplications);
export const getLoanApplication = (id: string) => api.get<LoanApplication>(endpoints.loanApplication(id));
/** Every offer, or only those that match the answers in the form. */
export const getLoanOffers = (match?: Parameters<typeof endpoints.loanOffersFor>[0]) => api.get<LoanOffer[]>(match ? endpoints.loanOffersFor(match) : endpoints.loanOffers);
/** Rejects with 409 when the offer has ended. */
export const getLoanOffer = (id: string) => api.get<LoanOffer>(endpoints.loanOffer(id));
/** Counts the tap for the lender. Nothing depends on the answer. */
export const tapLoanOffer = (id: string) => {api.post(endpoints.loanOfferTap(id)).catch(() => {});};
/** A lender without an ID or a name cannot be chosen, so it is left out. */
export const getLoanLenders = async (loanType: string, state: string): Promise<LoanLender[]> => {
  const answer = await api.get<LoanLender[] | {items?: LoanLender[]} | null>(endpoints.loanLenders(loanType, state));
  const list = Array.isArray(answer) ? answer : answer?.items;
  // Without a list, the app cannot say that there are no lenders.
  if (!Array.isArray(list)) {throw new Error('The list of lenders could not be read');}
  return list.filter(x => !!x?.id && !!x.name);
};
export const requestFunds = (b: {name: string; stage: string; amount: number; pitch: string}) => api.post(endpoints.fundingRequest, b);
