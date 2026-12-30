import {Loan} from '../../types/models';

export interface LoanFormProduct {loan_type: string; min_amount: number; max_amount: number; tenures: number[]; rate?: number}
/** What the Apply for a loan form offers. The server owns every list and limit. */
export interface LoanForm {
  enabled: boolean; loan_types: string[]; occupations: string[]; products: LoanFormProduct[]; states: string[];
  consent: string; fee: number; coins_back: number; note?: string;
}
/** PAN, Aadhaar and bank details go straight to the server. Never put this in the store or in a thunk argument. */
export interface LoanApplicationBody {
  loan_type: string; occupation: string; amount: number; tenure: number;
  name: string; email: string; monthly_income: number; purpose: string; consent: true;
  city?: string; state?: string; pan?: string; aadhaar?: string; bank_name?: string; account_number?: string; ifsc?: string;
}
export interface LoanApplication {
  id: string; loan_type: string; occupation: string; amount: number; tenure: number; emi: number; rate: number;
  approved_amount: number | null; status: string; verification?: string; applied_at: string;
  /** Present only while the fee can still be paid. */
  fee?: {amount: number; coins_back: number} | null;
}
export interface LoanState {/** Loans taken before the application form existed. */ items: Loan[]; applications: LoanApplication[]}
