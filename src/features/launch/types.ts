export type LaunchStatus = 'upcoming' | 'live' | 'ended' | 'drawn' | 'off';
export interface LaunchSlice {percent: number; chance: number}
export interface LaunchDraw {prize: string; winners: number; drawnAt: number | null; names: string[]}
export interface LaunchMe {
  /** The discount won. 0 means no discount, null means not spun yet. */ spin: number | null;
  canSpin: boolean; /** What one piece costs this user now. */ price: number;
  discountUsed: boolean; entered: boolean; won: boolean;
}
export interface Launch {
  id: string; title: string; status: LaunchStatus; startsAt: number; endsAt: number;
  /** The link of the picture expires after an hour, so launches are never kept on the phone. */
  product: {id: string; name: string; price: number; oldPrice: number; image: string | null; /** The server's name of a drawing. */ art: string};
  maxPct: number; slices: LaunchSlice[]; /** Null without a lucky draw. */ draw: LaunchDraw | null; me: LaunchMe;
}
/** `slice` counts from 0 in the slices of the wheel. */
export interface LaunchSpin {slice: number; percent: number}
export interface LaunchState {items: Launch[]; /** Add it to the clock of the phone to get the time of the server. */ skew: number}
