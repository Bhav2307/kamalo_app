import type {RootState} from '../../app/store';
import type {PhysicalCard} from './types';
export const selectCard = (s: RootState) => s.card;

export const selectHasCard = (s: RootState): boolean => !!s.card.home?.card;
/** The plastic card the user ordered. Null when it can be ordered. */
export const selectPhysical = (s: RootState): PhysicalCard | null => s.card.physical ?? null;
const PHYSICAL: Record<string, string> = {PENDING: 'Confirming', REQUESTED: 'Requested'};
export const physicalStatus = (p: PhysicalCard): string => PHYSICAL[p.status] ?? p.status;
const STATUS: Record<string, string> = {ACTIVE: 'Active', LOCKED: 'Locked', BLOCKED: 'Blocked'};
/** One line about the prepaid card, for menus. */
export const selectCardLine = (s: RootState): string => {
  const card = s.card.home?.card;
  return card ? `${STATUS[card.status] ?? card.status} · •••• ${card.last4}` : 'Get your card';
};
