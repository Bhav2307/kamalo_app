import type {RootState} from '../../app/store';
import type {Launch} from './types';

export const selectLaunch = (id: string) => (s: RootState): Launch | undefined => s.launch.items.find(l => l.id === id);
