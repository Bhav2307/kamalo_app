import type {RootState} from '../../app/store';
import type {Hunt} from './types';

/** Null while it is unknown or switched off. Then nothing of the hunt is shown. */
export const selectHunt = (s: RootState): Hunt | null => (s.hunt.data?.enabled ? s.hunt.data : null);

const READY = ['ready', 'available', 'unlocked'];
const USED = ['used', 'done', 'claimed', 'spun'];
/** For a status this app does not know, the number of payments decides. The server has the last word when the wheel is turned. */
export const spinState = ({status, paidToday, needed, freeLeft}: Hunt['spin']): 'free' | 'ready' | 'locked' | 'used' => {
  if (status === 'free' || (!status && freeLeft > 0)) {return 'free';}
  if (USED.includes(status)) {return 'used';}
  if (READY.includes(status)) {return 'ready';}
  return status === 'locked' || paidToday < needed ? 'locked' : 'ready';
};
