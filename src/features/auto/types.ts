import {Mandate} from '../../types/models';
export interface AutoState {mandates: Mandate[]; status: 'idle' | 'loading' | 'error'; error: string | null}
