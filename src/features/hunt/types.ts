export interface HuntStep {id: string; title: string; done: boolean}
export interface SpinSlice {label: string; coins: number; color: string | null}
/** Something to open: a scratch card, or a weekly or squad reward to claim. */
export interface HuntCard {id: string; type: string; title: string; coins: number | null; expires: number | null}
export interface ClueStep {text: string; screen: string}
export interface Clue extends ClueStep {alternate: ClueStep | null; expires: number | null}
export interface Hunt {
  enabled: boolean; minAmount: number;
  goal: {completed: number; total: number; done: boolean; coins: number; rewarded: boolean; steps: HuntStep[]};
  spin: {status: string; paidToday: number; needed: number; freeLeft: number; slices: SpinSlice[]};
  cards: HuntCard[]; clue: Clue | null;
  week: {days: {date: string; paid: boolean}[]; paidDays: number; goal: number; coins: number; done: boolean};
  squad: {paid: number; goal: number; coins: number; done: boolean};
  streak: {count: number; max: number; today: boolean};
  /** The day in India that these numbers belong to. */ day: string;
}
/** `slice` counts from 0 in the slices of the wheel. */
export interface SpinResult {coins: number; slice: number; label: string; free: boolean}
export interface OpenResult {coins: number; clue: Clue | null}
export interface PastReward {id: string; title: string; coins: number; ts: number | null}
export interface Leader {key: string; rank: number; name: string; coins: number; me: boolean}
export interface HuntPath {id: string; title: string; text: string; progress: number | null; goal: number | null}
export interface HuntState {data: Hunt | null; error: string | null}
