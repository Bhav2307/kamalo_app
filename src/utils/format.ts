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
export const coinValue = (coins: number): number => coins / RULES.coinsPerRupee;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDate = (ts: number): string => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
export const fmtDateTime = (ts: number): string => {
  const d = new Date(ts);
  const h = d.getHours() % 12 || 12;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${h}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'am' : 'pm'}`;
};
export const uid = (prefix: string): string => prefix + Math.random().toString(36).slice(2, 8).toUpperCase() + String(Date.now()).slice(-4);
export const randomDigits = (n: number): string => Array.from({length: n}, () => Math.floor(Math.random() * 10)).join('');
