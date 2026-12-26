import {Ticket} from '../../types/models';
export interface SupportState {tickets: Ticket[]; chat: {me: boolean; t: string}[]; status: 'idle' | 'loading' | 'error'; error: string | null}
