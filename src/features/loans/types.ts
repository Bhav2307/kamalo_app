import {Loan} from '../../types/models';

export interface LoanFormProduct {loan_type: string; min_amount: number; max_amount: number; tenures: number[]; rate?: number}
/** What the Apply for a loan form offers. The server owns every list and limit. */
export interface LoanForm {
  enabled: boolean; loan_types: string[]; occupations: string[]; products: LoanFormProduct[]; states: string[];
  consent: string; fee: number; coins_back: number; note?: string;
  /** Which of name, email, dob and gender the user's profile lacks. */ missing?: string[]; genders?: string[];
}
/** The server takes the name, phone and email from the profile. PAN, Aadhaar and bank details go straight to the server. Never put this in the store or in a thunk argument. */
export interface LoanApplicationBody {
  /** Set when the user chose a lender. Never together with `offer_id`. */ lender_id?: string;
  /** Set when the user applies through a lender's offer. */ offer_id?: string;
  loan_type: string; occupation: string; amount: number; tenure: number; monthly_income: number; state: string; consent: true;
  purpose?: string; city?: string; pan?: string; aadhaar?: string; bank_name?: string; account_number?: string; ifsc?: string;
}
export interface LoanTerms {amount: number; rate: number; tenure: number; emi: number; apr?: number | null; fee?: number | null; lender?: string | null}
type Maybe<T> = T | null;
/** A lender the user can choose in the form. */
export interface LoanLender {id: string; name: string; /** Such as NBFC. */ type?: Maybe<string>; rbi_registration?: Maybe<string>; city?: Maybe<string>}
/** An offer of one lender. Anything that is optional for the lender can be null or empty. */
export interface LoanOffer {
  id: string; title: string; tag?: Maybe<string>; loan_type: string; lender: {name: string; rbi_registration?: Maybe<string>};
  interest_type?: Maybe<string>; benchmark?: Maybe<string>; method?: Maybe<string>;
  rate_min: number; rate_max?: Maybe<number>; apr_from?: Maybe<number>; apr_to?: Maybe<number>;
  example?: Maybe<{amount: number; tenure: number; rate: number; emi: number; fee?: Maybe<number>; apr?: Maybe<number>}>;
  amount_min: number; amount_max: number; tenures: number[];
  fee_type?: Maybe<string>; fee_value?: Maybe<number>; fee_min?: Maybe<number>; fee_max?: Maybe<number>; doc_charge?: Maybe<number>;
  /** EMIs to pay before prepayment is allowed. */ prepay_after?: Maybe<number>; /** Percent of the amount prepaid. */ prepay_charge?: Maybe<number>; penal_type?: Maybe<string>; penal_value?: Maybe<number>; bounce_charge?: Maybe<number>;
  age_min?: Maybe<number>; age_max?: Maybe<number>; min_income?: Maybe<number>; min_cibil?: Maybe<number>;
  occupations: string[]; states: string[]; collateral?: Maybe<string>; documents?: Maybe<string[]>; features?: Maybe<string[]>;
  cooling_days?: Maybe<number>; kfs_url?: Maybe<string>;
}
export interface LoanApplication {
  /** `tenure` and `emi` are 0 when the user gave no tenure. */
  id: string; loan_type: string; occupation: string; amount: number; tenure: number; emi: number; rate: number;
  approved_amount: number | null; status: string; verification?: string; applied_at: string;
  /** The lender's name. Null when the application is open to every lender. */ lender?: string | null;
  /** Set only when the user applied through an offer. */ offer_id?: string | null;
  /** What the lender approved. Until then `amount`, `rate` and `emi` are only indicative. */ terms?: LoanTerms | null;
  /** Present only while the fee can still be paid. */
  fee?: {amount: number; coins_back: number} | null;
}
export interface LoanState {/** Loans taken before the application form existed. */ items: Loan[]; applications: LoanApplication[]}
