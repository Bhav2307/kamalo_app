import type {Hotel, Title} from './types';

/** The search has no number of rooms, so a booking is for one party. */
export const MAX_HOTEL_ADULTS = 6;
export const MAX_CHILDREN = 4;
export const MAX_NIGHTS = 30;
export const CHILD_AGES = Array.from({length: 18}, (_, i) => i);
export const CHILD_TITLES: Title[] = ['Mstr', 'Miss'];

/** Both days are YYYY-MM-DD. */
export const nights = (checkIn: string, checkOut: string): number => Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86400000);
export const nightsText = (n: number): string => (n === 1 ? '1 night' : `${n} nights`);
export const partyText = (adults: number, children: number): string =>
  [adults === 1 ? '1 adult' : `${adults} adults`, ...(children ? [children === 1 ? '1 child' : `${children} children`] : [])].join(' · ');

export const HOTEL_SORTS = ['Cheapest', 'Name'] as const;
export type HotelSort = (typeof HOTEL_SORTS)[number];
/** With `refundable`, only the offers that can be refunded count, and so does their price. */
export const arrangeHotels = (hotels: Hotel[], sort: HotelSort, only: {refundable: boolean; name: string}): Hotel[] => {
  const name = only.name.trim().toLowerCase();
  return hotels.flatMap((h): Hotel[] => {
    if (!h.name.toLowerCase().includes(name)) {return [];}
    if (!only.refundable) {return [h];}
    const offers = h.offers.filter(o => o.refundable);
    return offers.length ? [{...h, offers, minPrice: Math.min(...offers.map(o => o.price))}] : [];
  }).sort((a, b) => (sort === 'Name' ? a.name.localeCompare(b.name) : 0) || a.minPrice - b.minPrice);
};
