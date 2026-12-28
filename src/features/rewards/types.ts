import {CoinShare, Journey, Ledger, Preset} from '../../types/models';

export interface RewardsState {
  preset: Preset; ledger: Ledger; goldEarn: number; community: number; streak: number; recent: string[];
  mission: boolean[]; drive: boolean[]; /** null until the server has sent it. */ breakdown: CoinShare[] | null; journey: Journey | null; status: 'idle' | 'loading' | 'error'; error: string | null;
}
