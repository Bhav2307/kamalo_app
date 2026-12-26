import {Loan} from '../../types/models';
export interface LoanState {items: Loan[]; status: 'idle' | 'loading' | 'error'; error: string | null}
