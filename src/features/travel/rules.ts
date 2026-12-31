import type {ProviderStatus} from '../../types/models';
import type {TravelType, TripStatus} from './types';

const STATUSES: TripStatus[] = ['draft', 'queued', 'pending', 'confirmed', 'failed', 'cancelling', 'cancelled'];
export const toTripStatus = (v?: string | null): TripStatus => STATUSES.find(s => s === v) ?? 'unknown';

/** Whether the trip was paid for. Undefined when the app cannot tell, and then it must not offer to book again. */
export const isPaidTrip = (s: TripStatus): boolean | undefined => (s === 'unknown' ? undefined : s !== 'draft' && s !== 'failed');

/** The result of a booking, in the words the orders use. */
export const tripProvider = (v?: string | null): ProviderStatus | undefined => {
  switch (toTripStatus(v)) {
    case 'queued': case 'pending': return 'pending';
    case 'confirmed': return 'success';
    case 'failed': return 'failed';
    default: return undefined;
  }
};

const MINUTE = 60000;
/** How long the server keeps the price of a new booking. */
export const HOLD_MS: Record<TravelType, number> = {flight: 10 * MINUTE, bus: 10 * MINUTE, hotel: 3 * MINUTE};
/** The end of a booking that was just made. When the clock of the phone is wrong, the usual time is used. The server has the last word. */
export const holdEnd = (type: TravelType, expiresAt: number | null, now = Date.now()): number => {
  const left = (expiresAt ?? 0) - now;
  return now + (left > 0 && left <= HOLD_MS[type] ? left : HOLD_MS[type]);
};

/** Where the money of a cancelled hotel goes: all of it back the way it was paid, a part of it to the KAMALO Wallet. Undefined when the server has not said how much. */
export const refundTo = (t: {amount: number; refundAmount: number | null}): 'none' | 'wallet' | 'source' | undefined =>
  t.refundAmount === null ? undefined : t.refundAmount <= 0 ? 'none' : t.refundAmount < t.amount ? 'wallet' : 'source';

/** How often the server asks the provider about a booking. Asking it more often brings nothing new. */
export const CHECK_MS = 2 * MINUTE;
/** The result is still on its way. */
export const isWaiting = (s: TripStatus): boolean => s === 'queued' || s === 'pending' || s === 'cancelling';
