/** ACTIVE, LOCKED or BLOCKED. */
export interface PrepaidCard {status: string; last4: string}
/** The plastic card. PENDING: the partner gave no clear answer. REQUESTED: the order was accepted. A failed order is no order. */
export interface PhysicalCard {status: string; orderNo?: string; /** Comes with the first answer or never. */ tracking?: string; /** What Zokudo charged for it, in rupees. Only the answer to the order has it. */ fee?: number}
export interface DeliveryAddress {address1: string; city: string; state: string; zip_code: string}
export interface PrepaidHome {registered: boolean; card: PrepaidCard | null; /** Null when none was ordered, or the order failed. */ physical?: PhysicalCard | null}
/** A load the server has not finished, or never answered. Its id is sent again, so the card is never loaded twice. */
export interface PendingLoad {requestId: string; amount: number}
export interface CardState {/** Missing until the server has sent it. */ home?: PrepaidHome; pendingLoad?: PendingLoad; physical?: PhysicalCard}
export interface CardLoad {id: string; amount: number; status: string; ts: number | null}
export interface Registration {
  title: 'Mr' | 'Mrs'; gender: 'M' | 'F'; email?: string; address1: string; address2: string; city: string; state: string; zip_code: string;
}
/** Held only by the sheet that shows them. Never put them in the store, in storage or in a log. */
export interface CardDetails {number: string; /** MM/YY */ expiry: string; cvv: string; type: string}
/** `pending`: there is no final answer yet, so ask again. `unknown`: a status this app does not know. It must never look paid. */
export type UpiStatus = 'success' | 'failed' | 'cancelled' | 'pending' | 'unknown';
export interface UpiResult {status: UpiStatus; ts: number | null}
export interface CardTransaction {id: string; type: string; amount: number; status: string; ts: number | null}
export type CardAction = 'lock' | 'unlock' | 'block';
