export type TravelType = 'flight' | 'bus' | 'hotel';
/** `unknown` is a status that this app does not know. It is never shown as booked, or as free to pay again. */
export type TripStatus = 'draft' | 'queued' | 'pending' | 'confirmed' | 'failed' | 'cancelling' | 'cancelled' | 'unknown';

/** Spelled as the server wants it: it takes anything else as Economy, without an error. */
export type CabinClass = 'Economy' | 'PremiumEconomy' | 'Business' | 'First';
/** Days are YYYY-MM-DD. */
export interface FlightSearch {origin: string; destination: string; departDate: string; adults: number; cabinClass: CabinClass}
export interface BusSearch {sourceId: string; destinationId: string; date: string}
export interface HotelSearch {cityId: string; cityName: string; checkIn: string; checkOut: string; adults: number; childrenAges: number[]}

export interface City {id: string; name: string}
/** What a search found. The server forgets it after 15 minutes and then answers 410. */
export interface Found<T> {searchId: string; items: T[]}

/** Times are those of the airport, without a time zone. */
export interface Flight {
  id: string; airline: string; flightNo: string; depTime: string; arrTime: string; durationMin: number; stops: number; price: number;
  refundable: boolean; seatsLeft: number | null; cabinBaggage: string; checkinBaggage: string;
}
export interface Bus {
  id: string; operator: string; busType: string; departure: string; arrival: string; durationMin: number; fareMin: number; fareMax: number;
  seatsAvailable: number; ac: boolean; sleeper: boolean; amenities: string[];
}
export interface Seat {no: string; row: number; col: number; deck: string; fare: number; available: boolean; ladies: boolean; sleeper: boolean}
export interface BusStop {id: string; name: string; time: string}
export interface SeatMap {seats: Seat[]; boarding: BusStop[]; dropping: BusStop[]; decks: number; rows: number; cols: number}
/** The price is for the whole stay. The shape of the policies is not documented, so they are kept as they came. */
export interface HotelOffer {id: string; rooms: string[]; price: number; tax: number; refundable: boolean; policies: unknown}
export interface Hotel {code: string; name: string; minPrice: number; offers: HotelOffer[]}

export interface Contact {email: string; mobile: string}
export type Title = 'Mr' | 'Mrs' | 'Ms' | 'Miss' | 'Mstr';
export type Gender = 'Male' | 'Female';
export interface FlightPassenger {title: Title; firstName: string; lastName: string; gender: Gender}
export interface BusPassenger {seat: string; name: string; age: number; gender: Gender}
export interface Guest {title: Title; firstName: string; lastName: string; type: 'Adult' | 'Child'}

/** A booking, paid or not. */
export interface Trip {
  id: string; type: TravelType; status: TripStatus; title: string; /** The fixed price. */ amount: number;
  /** When an unpaid booking ends, by the clock of the phone. */
  expiresAt: number | null;
  coinsToEarn: number; canCancel: boolean; pnr: string; confirmationNumber: string; refundAmount: number | null;
  /** What the provider sent: for a hotel its cancellation_policies, rate_conditions and supplements. */
  details: Record<string, unknown>; voucher: unknown;
}
