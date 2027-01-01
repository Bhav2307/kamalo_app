/**
 * Two reads of the same data can overlap, and the older one can answer last. Each read takes a number when it starts,
 * so that an older answer never replaces a newer one.
 */
export type Part =
  | 'profile' | 'rewards' | 'orders' | 'wallet'
  | 'breakdown' | 'journey' | 'mandates' | 'loans' | 'applications' | 'shop' | 'notices' | 'tickets' | 'community' | 'methods' | 'digitalGold' | 'goldRates' | 'hunt' | 'launches' | 'launch';

let last = 0;
const newest: Partial<Record<Part, number>> = {};

/** Call it before the request is sent. */
export const startRead = (): number => ++last;
/** Money or Coins just moved: whatever was asked for these parts before `read` is out of date, even if nothing newer has arrived. */
export const outdate = (parts: readonly Part[], read: number): void => {parts.forEach(p => {newest[p] = Math.max(newest[p] ?? 0, read);});};
/** True when nothing newer is known, and then this read counts as the newest. Call it only for an answer that did arrive. */
export const isNewest = (part: Part, read: number): boolean => {
  if (read < (newest[part] ?? 0)) {return false;}
  newest[part] = read;
  return true;
};
