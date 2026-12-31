import type {CheckoutProof} from '../../services/razorpay';
import {AutoMethod, Community, Mandate} from '../../types/models';
/** A UPI mandate that the bank has not answered yet. `proof` is there until the server has taken it. */
export interface WaitingMandate {id: string; name: string; proof?: CheckoutProof}
export interface AutoState {
  mandates: Mandate[]; community: Community | null; status: 'idle' | 'loading' | 'error'; error: string | null;
  /** Kept over a restart. Missing in what an older version of the app saved. */ waiting?: WaitingMandate[];
}
/** The biller's code and the customer number say which bill is paid. `max` is the highest single debit. */
export interface MandateTerms {method: AutoMethod; amount: number; max: number; biller: string; ref: string}
/** A mandate that waits for approval, as the server made it. Its method cannot change: another method needs a new mandate. */
export interface MandateDraft {id: string; method: AutoMethod; amount: number; max: number}
/** `gone` means that this mandate can never be approved, so the user has to start again. */
export interface MandateFailure {message: string; gone?: boolean; /** Checkout closed without a result. The user may have approved in the UPI app all the same. */ unsure?: boolean}
export type BankAnswer = 'active' | 'waiting' | 'failed';
