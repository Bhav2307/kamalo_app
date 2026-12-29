import {CoinShare, Journey, Ledger, Preset} from '../../types/models';

/** What the server says before Coins are sent. The one-time code goes to the recipient's phone. */
export interface CoinQuote {otpRequestId: string; sentTo: string; /** null when the server did not say. */ feeCoins: number | null}
export interface CoinTransfer {id: string; /** null when the server did not say. */ sent: boolean | null; coins: number; who: string; ts: number | null; status: string}

export interface RewardsState {
  preset: Preset; ledger: Ledger; goldEarn: number; community: number; streak: number; recent: string[];
  mission: boolean[]; drive: boolean[]; /** null until the server has sent it. */ breakdown: CoinShare[] | null; journey: Journey | null; status: 'idle' | 'loading' | 'error'; error: string | null;
}
