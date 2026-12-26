import {PayRequest, Transaction} from '../../types/models';
export interface OrdersState {items: Transaction[]; status: 'idle' | 'loading' | 'error'; error: string | null}
export interface PayInput {request: PayRequest; method: string; useCoins: boolean; outcome: 'success' | 'failure'}
export interface PayResult {txId: string; ok: boolean; amount: number; coins: number}
