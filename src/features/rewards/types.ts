import {Ledger, Preset} from '../../types/models';

export interface RewardsState {
  preset: Preset; ledger: Ledger; goldEarn: number; community: number; streak: number; recent: string[];
  mission: boolean[]; drive: boolean[]; status: 'idle' | 'loading' | 'error'; error: string | null;
}
