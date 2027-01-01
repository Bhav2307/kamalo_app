import {RULES} from './rules';
const group = (n: number): string => {
  const s = String(Math.abs(Math.round(n)));
  const head = s.slice(0, -3);
  const tail = s.slice(-3);
  const grouped = head ? `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${tail}` : tail;
  return (n < 0 && Math.round(n) !== 0 ? '-' : '') + grouped;
};
/** Indian digit grouping, without relying on Intl being present on the device. */
export const fmt = group;
export const inr = (n: number): string => `₹${group(n)}`;
/** Payment amounts can carry paise (fee and GST). Whole rupees are shown without them. */
export const money = (n: number): string => {
  const paise = Math.round(Math.abs(n) * 100);
  const rest = paise % 100;
  return `${n < 0 && paise ? '-' : ''}₹${group(Math.floor(paise / 100))}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
};
/** How much lower the price is than the old one, in whole percent. */
export const percentOff = ({p, m}: {p: number; m: number}): number => (m > p ? Math.floor(((m - p) / m) * 100) : 0);
/** What the customer paid for an order: the bill, the platform fee and its GST. */
export const paidTotal = (o: {amount: number; platformFee?: number; feeGst?: number}): number =>
  Math.round((o.amount + (o.platformFee ?? 0) + (o.feeGst ?? 0)) * 100) / 100;
/** Only the digits of what was typed. */
export const digits = (v: string): string => v.replace(/\D/g, '');
export const coinValue = (coins: number): number => coins / RULES.coinsPerRupee;

/** A loan tenure: 1 month, 12 months. */
export const months = (n: number): string => `${n} month${n > 1 ? 's' : ''}`;

/** The short name on screen. The server always gets the full one. */
export const loanTypeName = (type: string): string => (type === 'Loan against property' ? 'LAP' : type);

/** A streak: 1 day, 5 days. */
export const days = (n: number): string => `${n} day${n === 1 ? '' : 's'}`;

/** Time left, as 4:05. */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = (ts: number): string => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
/** The day in India, whatever the time zone of the phone. The server's debit dates are midnight in India. */
export const fmtIndiaDate = (ts: number): string => {
  const d = new Date(ts + 5.5 * 3600000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
export const fmtTime = (ts: number): string => {
  const d = new Date(ts);
  return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'am' : 'pm'}`;
};
export const fmtDateTime = (ts: number): string => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${fmtTime(ts)}`;
};
/** YYYY-MM-DD for the server. It uses the local day: toISOString() would give the day before in India. */
export const isoDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The reverse of isoDate. Null when it is not a date. */
export const fromIsoDate = (v?: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? '');
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};
/** The day in India as YYYY-MM-DD, whatever the time zone of the phone. */
export const indiaDay = (now = Date.now()): string => new Date(now + 5.5 * 3600000).toISOString().slice(0, 10);
export const uid = (prefix: string): string => prefix + Math.random().toString(36).slice(2, 8).toUpperCase() + String(Date.now()).slice(-4);
/** A version 4 UUID, to tell one request from another. It is not a secret. */
export const uuid = (): string => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const r = Math.floor(Math.random() * 16);
  return (c === 'x' ? r : (r % 4) + 8).toString(16);
});
