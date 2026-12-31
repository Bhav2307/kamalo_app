import {PayRequest, ProviderStatus, Transaction, TxStatus} from '../../types/models';
/** A checkout that succeeded on Razorpay but that the server has not confirmed yet. Kept on the phone until it is. */
export interface PendingPay {intentId: string; razorpay_payment_id: string; razorpay_signature: string; /** The server also books the trip, which takes longer. */ travel?: true; /** The fee for full KYC. */ kycFee?: true}
export interface OrdersState {items: Transaction[]; status: 'idle' | 'loading' | 'error'; error: string | null; pending?: PendingPay[]}
export interface PayInput {
  request: PayRequest; method: string; useCoins: boolean; requestId?: string;
  /** The total the user has seen. When the server's total differs (or this is null) nothing is paid and the charges come back for review. */
  approvedTotal?: number | null;
}
/** What the user pays: the bill after Coins (payable), plus the platform fee and its GST. */
export interface Charges {amount: number; payable: number; platformFee: number; feeGst: number; total: number}
export interface PayReview {review: Charges}
/** `ok` is false for a recharge, bill or trip that was refused, although the money was taken. The server refunds it. */
export interface PayResult {/** Empty when the server makes no order, which only the full KYC fee may do. */ txId: string; ok: boolean; amount: number; coins: number; provider?: ProviderStatus; /** The scratch card this payment earned. */ huntCard?: string; /** Travel only: the server's reason, and what happened to the order. */ message?: string; orderStatus?: TxStatus}
