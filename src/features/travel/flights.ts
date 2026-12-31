import {fmtTime} from '../../utils/format';
import type {CabinClass, Flight, Gender, Title} from './types';

/** The server forgets a search after 15 minutes. */
export const SEARCH_MS = 15 * 60000;
export const MAX_ADULTS = 9;

export const CABINS: Record<CabinClass, string> = {Economy: 'Economy', PremiumEconomy: 'Premium Economy', Business: 'Business', First: 'First'};

export const SORTS = ['Cheapest', 'Fastest', 'Earliest'] as const;
export type Sort = (typeof SORTS)[number];
export const arrange = (flights: Flight[], sort: Sort, nonStop: boolean): Flight[] => {
  const by: Record<Sort, (a: Flight, b: Flight) => number> = {
    Cheapest: (a, b) => a.price - b.price, Fastest: (a, b) => a.durationMin - b.durationMin, Earliest: (a, b) => a.depTime.localeCompare(b.depTime),
  };
  return flights.filter(f => !nonStop || f.stops === 0).sort((a, b) => by[sort](a, b) || a.price - b.price);
};

/** The time at the airport, which comes without a time zone. */
export const flightTime = (at: string): string => {const ts = Date.parse(at); return Number.isFinite(ts) ? fmtTime(ts) : '';};
export const landsLater = (f: Flight): boolean => f.arrTime.slice(0, 10) > f.depTime.slice(0, 10);
export const duration = (min: number): string => `${Math.floor(min / 60)}h ${min % 60}m`;
export const stopsText = (n: number): string => (n === 0 ? 'Non-stop' : n === 1 ? '1 stop' : `${n} stops`);

/** The titles of an adult. Each belongs to one gender, so the form does not ask for it. */
export const ADULT_TITLES: Partial<Record<Title, Gender>> = {Mr: 'Male', Mrs: 'Female', Ms: 'Female'};
