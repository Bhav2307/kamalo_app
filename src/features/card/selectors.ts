import type {RootState} from '../../app/store';
export const selectCard = (s: RootState) => s.card;

export const selectHasCard = (s: RootState): boolean => !!s.card.home?.card;
const STATUS: Record<string, string> = {ACTIVE: 'Active', LOCKED: 'Locked', BLOCKED: 'Blocked'};
/** One line about the prepaid card, for menus. */
export const selectCardLine = (s: RootState): string => {
  const card = s.card.home?.card;
  return card ? `${STATUS[card.status] ?? card.status} · •••• ${card.last4}` : 'Get your card';
};
