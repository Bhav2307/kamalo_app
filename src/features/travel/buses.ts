import {fmtTime} from '../../utils/format';
import type {Bus, Gender, Seat} from './types';

export const MAX_SEATS = 6;

export const BUS_SORTS = ['Cheapest', 'Fastest', 'Earliest'] as const;
export type BusSort = (typeof BUS_SORTS)[number];
export const arrangeBuses = (buses: Bus[], sort: BusSort, only: {ac: boolean; sleeper: boolean}): Bus[] => {
  const by: Record<BusSort, (a: Bus, b: Bus) => number> = {
    Cheapest: (a, b) => a.fareMin - b.fareMin, Fastest: (a, b) => a.durationMin - b.durationMin, Earliest: (a, b) => a.departure.localeCompare(b.departure),
  };
  return buses.filter(b => (!only.ac || b.ac) && (!only.sleeper || b.sleeper)).sort((a, b) => by[sort](a, b) || a.fareMin - b.fareMin);
};

/** A time alone is shown as it was sent. A date with a time gives its time. */
export const busTime = (at: string): string => {const ts = at.includes('T') ? Date.parse(at) : NaN; return Number.isFinite(ts) ? fmtTime(ts) : at;};
const HOUR = /^\d{2}:\d{2}$/;
/** With times only, a bus that arrives earlier than it leaves arrives the next day. */
export const arrivesNextDay = (departure: unknown, arrival: unknown): boolean => {
  if (typeof departure !== 'string' || typeof arrival !== 'string') {return false;}
  if (HOUR.test(departure) && HOUR.test(arrival)) {return arrival < departure;}
  return departure.includes('T') && arrival.includes('T') && arrival.slice(0, 10) > departure.slice(0, 10);
};

export const deckName = (deck: string): string => (/^l/i.test(deck) ? 'Lower deck' : /^u/i.test(deck) ? 'Upper deck' : `Deck ${deck}`);
export interface Deck {name: string; /** From the front to the back. A gap is null. */ rows: (Seat | null)[][] | null; seats: Seat[]}
/**
 * The seats as they stand in the bus. The longer side runs down the screen, whichever of row and col that is.
 * When two seats claim the same place, `rows` is null and the seats are listed: a hidden seat could not be chosen.
 */
export const toDecks = (seats: Seat[]): Deck[] => {
  const range = (key: 'row' | 'col') => {const v = seats.map(s => s[key]); return {min: Math.min(...v), max: Math.max(...v)};};
  const [row, col] = [range('row'), range('col')];
  const turned = col.max - col.min > row.max - row.min;
  const [down, across] = turned ? [col, row] : [row, col];
  return [...new Set(seats.map(s => s.deck))].map(deck => {
    const own = seats.filter(s => s.deck === deck);
    const place = (s: Seat) => (turned ? [s.col, s.row] : [s.row, s.col]);
    const at = new Map(own.map(s => [place(s).join(), s]));
    const whole = at.size === own.length && [...own].every(s => Number.isInteger(s.row) && Number.isInteger(s.col)) && across.max - across.min < 7;
    const rows = whole ? Array.from({length: down.max - down.min + 1}, (_, i) => Array.from({length: across.max - across.min + 1}, (__, j) => at.get([down.min + i, across.min + j].join()) ?? null)) : null;
    return {name: deckName(deck), rows: rows && rows.filter((r, i) => r.some(Boolean) || (i > 0 && i < rows.length - 1)), seats: own};
  });
};

export const isAge = (v: string): boolean => /^\d{1,3}$/.test(v) && Number(v) >= 1 && Number(v) <= 120;
/** A seat for ladies is only for a woman, so the form does not ask. */
export const seatGender = (seat: Seat, picked: Gender | ''): Gender | '' => (seat.ladies ? 'Female' : picked);
