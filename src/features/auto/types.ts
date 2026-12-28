import {Community, Mandate} from '../../types/models';
export interface AutoState {mandates: Mandate[]; community: Community | null; status: 'idle' | 'loading' | 'error'; error: string | null}
