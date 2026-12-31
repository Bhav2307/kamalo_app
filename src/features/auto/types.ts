import {AutoMethod, Community, Mandate} from '../../types/models';
export interface AutoState {mandates: Mandate[]; community: Community | null; status: 'idle' | 'loading' | 'error'; error: string | null}
export interface MandateTerms {
  method: AutoMethod; amount: number; /** The highest single debit. */ max: number; purpose: string;
  /** The biller's code and the customer number. A wallet mandate needs both. */ biller?: string; ref?: string;
}
/** A mandate that waits for approval, as the server made it. Its method cannot change: another method needs a new mandate. */
export interface MandateDraft {id: string; method: AutoMethod; amount: number; max: number}
/** `gone` means that this mandate can never be approved, so the user has to start again. */
export interface MandateFailure {message: string; gone?: boolean}
