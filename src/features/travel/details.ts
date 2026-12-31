import {arrivesNextDay} from './buses';
import {fmtDate, fmtDateTime, fmtTime} from '../../utils/format';

const ENTITIES: Record<string, string> = {'&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'"};
/** Hotels send HTML in their conditions. */
const plain = (s: string): string =>
  s.replace(/<[^>]*>/g, ' ').replace(/&(nbsp|amp|lt|gt|quot|#39);/g, e => ENTITIES[e]).replace(/\s+/g, ' ').trim();
/** ChargeType, charge_type → Charge type */
const words = (key: string): string => {
  const w = key.replace(/_/g, ' ').replace(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
};
const isPlain = (v: unknown): v is string | number | boolean => typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && plain(v) !== '');
const show = (v: string | number | boolean): string => (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : plain(String(v)));

/**
 * The provider's terms, one line for each. Where their shape is not known, every value is shown with its name:
 * leaving out one that the app does not know could hide a charge.
 */
export const readable = (v: unknown): string[] => {
  if (isPlain(v)) {return [show(v)];}
  if (Array.isArray(v)) {return v.flatMap(readable);}
  if (!v || typeof v !== 'object') {return [];}
  const entries = Object.entries(v);
  const line = entries.flatMap(([k, x]) => (isPlain(x) ? [`${words(k)}: ${show(x)}`] : [])).join(' · ');
  return [...(line ? [line] : []), ...entries.flatMap(([k, x]) => (isPlain(x) ? [] : readable(x).map(l => `${words(k)}: ${l}`)))];
};

/** One line for each step of the cancellation charge. A step that has anything the app does not know is shown whole. */
export const policyLines = (v: unknown): string[] => (Array.isArray(v) ? v : [v]).flatMap(p => {
  const {FromDate, ChargeType, CancellationCharge, ...rest} = (p ?? {}) as Record<string, unknown>;
  // "2027-01-05 00:00:00", without a time zone.
  const from = typeof FromDate === 'string' ? Date.parse(FromDate.replace(' ', 'T')) : NaN;
  if (ChargeType !== 'Percentage' || typeof CancellationCharge !== 'number' || !Number.isFinite(from) || readable(rest).length) {return readable(p);}
  const start = `${fmtDate(from)}, ${fmtTime(from)}`;
  return [CancellationCharge === 0 ? `Cancel from ${start}: no charge` : `Cancel from ${start}: ${CancellationCharge}% charge`];
});

/** What the app shows of a journey, a stay or a voucher. The rest is left out: a flight also has the price of the search, which is not the price of the booking. */
const FACTS: [string, string][] = [
  ['Confirmation number', 'hotel_confirmation_number'], ['Invoice number', 'invoice_number'],
  ['Airline', 'airline'], ['Flight', 'flightNo'], ['Operator', 'operator'], ['Bus type', 'busType'], ['Hotel', 'hotel_name'], ['Rooms', 'room_names'],
  ['Flying from', 'origin'], ['Flying to', 'destination'], ['Travel date', 'date'], ['Departure', 'depTime'], ['Departure', 'departure'], ['Arrival', 'arrTime'], ['Arrival', 'arrival'],
  ['Boarding point', 'boarding'], ['Dropping point', 'dropping'], ['Check-in', 'check_in'], ['Check-out', 'check_out'],
  ['Fare type', 'fareName'], ['Refundable', 'refundable'], ['Cabin baggage', 'cabinBaggage'], ['Check-in baggage', 'checkinBaggage'],
  ['Passengers', 'passengers'], ['Guests', 'guests'],
];
/** The times are those of the place, so a time without a zone is shown as it was sent. */
const when = (s: string): string => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {return fmtDate(Date.parse(`${s}T00:00:00`));}
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) && Number.isFinite(Date.parse(s)) ? fmtDateTime(Date.parse(s)) : s;
};
/** A person is a text in a trip, and an object in a voucher. */
const person = (v: unknown): string => {
  if (isPlain(v)) {return show(v);}
  const {title, first_name, last_name} = (v ?? {}) as Record<string, unknown>;
  return [title, first_name, last_name].filter(isPlain).map(show).join(' ');
};
export const tripFacts = (details: Record<string, unknown>): [string, string][] => FACTS.flatMap(([label, key]): [string, string][] => {
  const value = details[key];
  const text = Array.isArray(value) ? value.map(person).filter(Boolean).join(', ') : isPlain(value) ? when(show(value)) : '';
  return text ? [[label, key === 'arrival' && arrivesNextDay(details.departure, details.arrival) ? `${text} (next day)` : text]] : [];
});
