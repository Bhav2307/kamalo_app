/** ACTIVE, LOCKED or BLOCKED. */
export interface PrepaidCard {status: string; last4: string}
export interface PrepaidHome {registered: boolean; card: PrepaidCard | null}
/** A load the server has not finished, or never answered. Its id is sent again, so the card is never loaded twice. */
export interface PendingLoad {requestId: string; amount: number}
export interface CardState {/** Missing until the server has sent it. */ home?: PrepaidHome; pendingLoad?: PendingLoad}
export interface CardLoad {id: string; amount: number; status: string; ts: number | null}
export interface Registration {
  title: 'Mr' | 'Mrs'; gender: 'M' | 'F'; email?: string; address1: string; address2: string; city: string; state: string; zip_code: string;
}
export interface CardTransaction {id: string; type: string; amount: number; status: string; ts: number | null}
export type CardAction = 'lock' | 'unlock' | 'block';
