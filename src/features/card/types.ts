import {Card} from '../../types/models';
export interface CardState extends Card {request: 'idle' | 'loading' | 'error'; error: string | null}
