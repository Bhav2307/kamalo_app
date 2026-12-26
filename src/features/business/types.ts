import {Business} from '../../types/models';
export interface BusinessState {shop: Business | null; status: 'idle' | 'loading' | 'error'; error: string | null}
