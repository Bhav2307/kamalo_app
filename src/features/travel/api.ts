import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {holdEnd, toTripStatus} from './rules';
import type {Bus, BusPassenger, BusSearch, BusStop, City, Contact, Flight, FlightPassenger, FlightSearch, Found, Guest, Hotel, HotelOffer, HotelSearch, Seat, SeatMap, TravelType, Trip} from './types';

/** The server asks the airlines, bus operators and hotels during these calls. */
const PROVIDER_TIMEOUT_MS = 45000;
export const TRIPS_PAGE = 20;

type List<T> = T[] | {items?: T[] | null} | null;
const rows = <T>(l: List<T>): T[] => (Array.isArray(l) ? l : l?.items) ?? [];
const isPrice = (n: unknown): n is number => typeof n === 'number' && n > 0;
const time = (at?: string | null): number | null => {const ts = Date.parse(at ?? ''); return Number.isFinite(ts) ? ts : null;};
const text = (v?: string | number | null): string => String(v ?? '');

interface ServerFound<T> {search_id?: string; items?: T[] | null}
/** An entry without an id cannot be booked, and one without a price must never be shown as ₹0. `map` returns null for these. */
const found = <S, T>(r: ServerFound<S> | null, map: (raw: S) => T | null): Found<T> => {
  if (!r?.search_id) {throw new Error('The search did not work. Try again.');}
  return {searchId: r.search_id, items: rows(r).flatMap(raw => map(raw) ?? [])};
};

interface ServerCity {id?: string | number; city_id?: string | number; name?: string; city_name?: string}
const toCities = (l: List<ServerCity>): City[] =>
  rows(l).map(c => ({id: text(c.id ?? c.city_id), name: c.name ?? c.city_name ?? ''})).filter(c => c.id && c.name);
export const getBusCities = async (q: string) => toCities(await api.get<List<ServerCity>>(endpoints.busCities(q)));
export const getHotelCities = async (q: string) => toCities(await api.get<List<ServerCity>>(endpoints.hotelCities(q)));

type ServerFlight = Partial<Omit<Flight, 'id'>> & {result_id?: string};
const toFlight = (f: ServerFlight): Flight | null => (f.result_id && isPrice(f.price) ? {
  id: f.result_id, airline: f.airline ?? '', flightNo: f.flightNo ?? '', depTime: f.depTime ?? '', arrTime: f.arrTime ?? '', durationMin: f.durationMin ?? 0,
  stops: f.stops ?? 0, price: f.price, refundable: !!f.refundable, seatsLeft: f.seatsLeft ?? null, cabinBaggage: f.cabinBaggage ?? '', checkinBaggage: f.checkinBaggage ?? '',
} : null);
/** Adults only: it is not confirmed whether the airlines need the date of birth of a child, and booking takes none. */
export const searchFlights = async (s: FlightSearch) => found(await api.post<ServerFound<ServerFlight> | null>(endpoints.flightSearch, {
  origin: s.origin, destination: s.destination, depart_date: s.departDate, adults: s.adults, children: 0, infants: 0, cabin_class: s.cabinClass,
}, PROVIDER_TIMEOUT_MS), toFlight);

type ServerBus = Partial<Omit<Bus, 'id'>> & {id?: string | number};
const toBus = (b: ServerBus): Bus | null => (b.id && isPrice(b.fareMin) ? {
  id: text(b.id), operator: b.operator ?? '', busType: b.busType ?? '', departure: b.departure ?? '', arrival: b.arrival ?? '', durationMin: b.durationMin ?? 0,
  fareMin: b.fareMin, fareMax: b.fareMax ?? b.fareMin, seatsAvailable: b.seatsAvailable ?? 0, ac: !!b.ac, sleeper: !!b.sleeper, amenities: b.amenities ?? [],
} : null);
export const searchBuses = async (s: BusSearch) => found(await api.post<ServerFound<ServerBus> | null>(endpoints.busSearch, {
  source_id: s.sourceId, destination_id: s.destinationId, date: s.date,
}, PROVIDER_TIMEOUT_MS), toBus);

interface ServerStop {id?: string | number; name?: string; time?: string}
interface ServerSeat {no?: string | number; row?: number; col?: number; deck?: string | number; fare?: number; available?: boolean; ladies?: boolean; sleeper?: boolean}
interface ServerSeats {seats?: ServerSeat[]; boardingPoints?: ServerStop[]; droppingPoints?: ServerStop[]; decks?: number; rows?: number; cols?: number}
const toStops = (l?: ServerStop[]): BusStop[] => (l ?? []).filter(p => p.id).map(p => ({id: text(p.id), name: p.name ?? '', time: p.time ?? ''}));
const toSeat = (s: ServerSeat): Seat => ({
  no: text(s.no), row: s.row ?? 0, col: s.col ?? 0, deck: text(s.deck), fare: s.fare ?? 0,
  available: !!s.available && isPrice(s.fare), ladies: !!s.ladies, sleeper: !!s.sleeper,
});
export const getSeats = async (searchId: string, tripId: string): Promise<SeatMap> => {
  const r = await api.post<ServerSeats | null>(endpoints.busSeats, {search_id: searchId, trip_id: tripId}, PROVIDER_TIMEOUT_MS);
  return {
    seats: (r?.seats ?? []).filter(s => text(s.no)).map(toSeat), boarding: toStops(r?.boardingPoints), dropping: toStops(r?.droppingPoints),
    decks: r?.decks ?? 1, rows: r?.rows ?? 0, cols: r?.cols ?? 0,
  };
};

interface ServerOffer {offer_id?: string; room_names?: string[] | string; price?: number; tax?: number; refundable?: boolean; cancellation_policies?: unknown}
interface ServerHotel {hotel_code?: string | number; hotel_name?: string; min_price?: number; offers?: ServerOffer[]}
const toOffer = (o: ServerOffer): HotelOffer | null => (o.offer_id && isPrice(o.price) ? {
  id: o.offer_id, rooms: [o.room_names ?? []].flat(), price: o.price, tax: o.tax ?? 0, refundable: !!o.refundable, policies: o.cancellation_policies ?? null,
} : null);
const toHotel = (h: ServerHotel): Hotel | null => {
  const offers = (h.offers ?? []).flatMap(o => toOffer(o) ?? []);
  return offers.length ? {code: text(h.hotel_code), name: h.hotel_name ?? '', minPrice: isPrice(h.min_price) ? h.min_price : Math.min(...offers.map(o => o.price)), offers} : null;
};
export const searchHotels = async (s: HotelSearch) => found(await api.post<ServerFound<ServerHotel> | null>(endpoints.hotelSearch, {
  city_id: s.cityId, city_name: s.cityName, check_in: s.checkIn, check_out: s.checkOut, adults: s.adults, children: s.childrenAges.length, children_ages: s.childrenAges,
}, PROVIDER_TIMEOUT_MS), toHotel);

interface ServerTrip {
  travel_id?: string; type?: string; status?: string; title?: string; amount?: number; trip?: Record<string, unknown> | null; expires_at?: string | null;
  coins_to_earn?: number; can_cancel?: boolean; pnr?: string | null; confirmation_number?: string | null; refund_amount?: number | null; voucher?: unknown;
}
const TYPES: TravelType[] = ['flight', 'bus', 'hotel'];
const toTrip = (t: ServerTrip | null, asked?: TravelType): Trip => {
  if (!t?.travel_id) {throw new Error('This trip could not be loaded. Try again.');}
  return {
    id: t.travel_id, type: TYPES.find(x => x === t.type) ?? asked ?? 'flight', status: toTripStatus(t.status), title: t.title ?? '', amount: t.amount ?? 0,
    expiresAt: time(t.expires_at), coinsToEarn: t.coins_to_earn ?? 0, canCancel: t.can_cancel === true, pnr: t.pnr ?? '', confirmationNumber: t.confirmation_number ?? '',
    refundAmount: t.refund_amount ?? null, details: t.trip ?? {}, voucher: t.voucher ?? null,
  };
};

/** Fixes the price for a few minutes. Nothing is charged. */
const book = async (type: TravelType, path: string, body: object): Promise<Trip> => {
  const trip = toTrip(await api.post<ServerTrip | null>(path, body, PROVIDER_TIMEOUT_MS), type);
  if (!isPrice(trip.amount)) {throw new Error('The price is not available right now');}
  return {...trip, expiresAt: holdEnd(type, trip.expiresAt)};
};
export const bookFlight = (searchId: string, resultId: string, contact: Contact, passengers: FlightPassenger[]) => book('flight', endpoints.flightBook, {
  search_id: searchId, result_id: resultId, ...contact,
  passengers: passengers.map(p => ({title: p.title, first_name: p.firstName, last_name: p.lastName, pax_type: 1, gender: p.gender === 'Male' ? 1 : 2})),
});
export const bookBus = (searchId: string, tripId: string, stops: {boardingId: string; droppingId: string}, contact: Contact, passengers: BusPassenger[]) =>
  book('bus', endpoints.busBook, {search_id: searchId, trip_id: tripId, boarding_id: stops.boardingId, dropping_id: stops.droppingId, ...contact, passengers});
/** The server wants an adult first. The age of a child is known from the search. */
export const bookHotel = (searchId: string, offerId: string, contact: Contact, guests: Guest[]) => book('hotel', endpoints.hotelBook, {
  search_id: searchId, offer_id: offerId, ...contact,
  guests: [...guests.filter(g => g.type === 'Adult'), ...guests.filter(g => g.type === 'Child')].map(g => ({title: g.title, first_name: g.firstName, last_name: g.lastName, type: g.type})),
});

/** `id` is the travel_id or the order ID. The server asks the provider again when a check is due. */
export const getTrip = async (id: string) => toTrip(await api.get<ServerTrip | null>(endpoints.trip(id), PROVIDER_TIMEOUT_MS));
/** Newest first, without the unpaid ones. */
export const getTrips = async (page: number) =>
  rows(await api.get<List<ServerTrip>>(endpoints.trips(page, TRIPS_PAGE))).filter(t => t.travel_id).map(t => toTrip(t));
export const getVoucher = async (id: string) => toTrip(await api.get<ServerTrip | null>(endpoints.tripVoucher(id), PROVIDER_TIMEOUT_MS));
/** Hotels only, and only while `canCancel` is true. */
export const cancelTrip = (id: string) => api.post<unknown>(endpoints.tripCancel(id), undefined, PROVIDER_TIMEOUT_MS);
