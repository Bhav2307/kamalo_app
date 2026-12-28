/** Business rules of KAMALO, kept pure so that they can be tested without the UI. */
import {Ledger, LedgerKind, Lot} from '../types/models';
import {uid} from './format';

export const DAY = 86400000;
/**
 * Business rules. The values below are the defaults built into the app; `applyRules` overwrites them with the
 * server's /v1/config. They are `let` exports, so every importer sees the new value.
 */
export let LIFE_DAYS = 90;
export let SILVER = 30000;
export let GOLD = 16000;
export const RULES = {coinsPerRupee: 100, coinCapPct: 10, upiMerchantPct: 50, upiPersonPct: 20, autoPct: 50, /** Highest debit of a mandate, as a multiple of its amount. */ mandateMaxMult: 1.2};
export interface RulesPayload {silver?: number; gold?: number; life_days?: number; coins_per_rupee?: number; coin_cap_pct?: number; upi_merchant_pct?: number; upi_person_pct?: number; auto_pct?: number}
const pos = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
/** Takes only positive numbers. Anything missing or invalid keeps the current value. */
export const applyRules = (r: RulesPayload | undefined): void => {
  if (!r) {return;}
  if (pos(r.silver)) {SILVER = r.silver;}
  if (pos(r.gold)) {GOLD = r.gold;}
  if (pos(r.life_days)) {LIFE_DAYS = r.life_days;}
  if (pos(r.coins_per_rupee)) {RULES.coinsPerRupee = r.coins_per_rupee;}
  if (pos(r.coin_cap_pct)) {RULES.coinCapPct = r.coin_cap_pct;}
  if (pos(r.upi_merchant_pct)) {RULES.upiMerchantPct = r.upi_merchant_pct;}
  if (pos(r.upi_person_pct)) {RULES.upiPersonPct = r.upi_person_pct;}
  if (pos(r.auto_pct)) {RULES.autoPct = r.auto_pct;}
};

export const emptyLedger = (): Ledger => ({lots: [], entries: []});
const live = (l: Ledger, now: number): Lot[] => l.lots.filter(x => x.left > 0 && x.exp > now).sort((a, b) => a.exp - b.exp);
export const balance = (l: Ledger, now = Date.now()): number => l.lots.reduce((s, x) => s + (x.exp > now ? x.left : 0), 0);

export const addLot = (l: Ledger, amt: number, desc: string, ts = Date.now(), kind: LedgerKind = 'earn'): Ledger => {
  const lot: Lot = {id: uid('LT'), amt, left: amt, earned: ts, exp: ts + LIFE_DAYS * DAY, src: desc};
  return {lots: [...l.lots, lot], entries: [{id: uid('LG'), ts, kind, coins: amt, desc, lots: [{id: lot.id, used: amt}]}, ...l.entries]};
};

/** First in, first out: the lots that expire first are used first. Returns null if there are not enough Coins. */
export const planBurn = (l: Ledger, coins: number, now = Date.now()): {lot: Lot; used: number}[] | null => {
  const out: {lot: Lot; used: number}[] = [];
  let need = coins;
  for (const lot of live(l, now)) {
    if (need <= 0) {break;}
    const used = Math.min(lot.left, need);
    out.push({lot, used});
    need -= used;
  }
  return need > 0 ? null : out;
};

export const burn = (l: Ledger, coins: number, desc: string, now = Date.now()): Ledger => {
  const plan = planBurn(l, coins, now);
  if (!plan || coins <= 0) {return l;}
  const used = new Map(plan.map(p => [p.lot.id, p.used]));
  return {
    lots: l.lots.map(x => (used.has(x.id) ? {...x, left: x.left - (used.get(x.id) as number)} : x)),
    entries: [{id: uid('LG'), ts: now, kind: 'burn', coins: -coins, desc, lots: plan.map(p => ({id: p.lot.id, used: p.used}))}, ...l.entries],
  };
};

export const expire = (l: Ledger, now = Date.now()): Ledger => {
  const dead = l.lots.filter(x => x.exp <= now && x.left > 0);
  if (!dead.length) {return l;}
  return {
    lots: l.lots.map(x => (x.exp <= now ? {...x, left: 0} : x)),
    entries: [...dead.map(x => ({id: uid('LG'), ts: x.exp, kind: 'expire' as const, coins: -x.left, desc: `Expired · ${x.src}`, lots: [{id: x.id, used: x.left}]})), ...l.entries],
  };
};

export const ledgerTotals = (l: Ledger) => ({
  earned: l.entries.filter(e => e.coins > 0).reduce((s, e) => s + e.coins, 0),
  used: Math.abs(l.entries.filter(e => e.kind === 'burn').reduce((s, e) => s + e.coins, 0)),
  expired: Math.abs(l.entries.filter(e => e.kind === 'expire').reduce((s, e) => s + e.coins, 0)),
});

export const daysTo = (ts: number, now = Date.now()): number => Math.max(0, Math.ceil((ts - now) / DAY));
export const expiryInfo = (l: Ledger, now = Date.now()) => {
  const lots = live(l, now);
  const soon = lots.filter(x => x.exp - now <= 7 * DAY);
  return {
    soonCoins: soon.reduce((s, x) => s + x.left, 0),
    soonDays: soon.length ? daysTo(soon[0].exp, now) : 0,
    next: lots.length
      ? {coins: lots.filter(x => daysTo(x.exp, now) === daysTo(lots[0].exp, now)).reduce((s, x) => s + x.left, 0), days: daysTo(lots[0].exp, now)}
      : {coins: 0, days: 0},
    within30: lots.filter(x => x.exp - now <= 30 * DAY).reduce((s, x) => s + x.left, 0),
  };
};

/** Coins can pay at most RULES.coinCapPct (10%) of an amount. RULES.coinsPerRupee (100) Coins = ₹1. */
export const coinDiscount = (amount: number, coins: number): number => Math.max(0, Math.min(Math.floor((amount * RULES.coinCapPct) / 100), Math.floor(coins / RULES.coinsPerRupee)));
export const hasSilver = (coins: number): boolean => coins >= SILVER;
export const silverPct = (coins: number): number => Math.min(100, (coins / SILVER) * 100);
export const toSilver = (coins: number): number => Math.max(0, SILVER - coins);

export const isMerchant = (pn: string, mc?: string): boolean => !!mc || /store|shop|kirana|mart|bill|power/i.test(pn);
export const upiCoins = (amount: number, merchant: boolean): number => Math.round((amount * (merchant ? RULES.upiMerchantPct : RULES.upiPersonPct)) / 100);
export const autoCoins = (monthly: number): number => Math.round((monthly * RULES.autoPct) / 100);
export const mandateMax = (amount: number): number => Math.max(amount, Math.round((amount * RULES.mandateMaxMult) / 100) * 100);

export interface LoanProduct {key: string; name: string; hint: string; min: number; max: number; /** One rate and one fee for each lender. */ rate: number[]; fee: number[]; tenures: number[]; flat?: boolean; kyc: 'min' | 'full'}
export const emiOf = (p: number, yearlyRate: number, months: number): number => {
  const m = yearlyRate / 1200;
  return m === 0 ? Math.round(p / months) : Math.round((p * m * Math.pow(1 + m, months)) / (Math.pow(1 + m, months) - 1));
};
const nearest1000 = (n: number): number => Math.round(n / 1000) * 1000;
export const loanMax = (p: LoanProduct, income: number): number => nearest1000(Math.min(p.max, income * (p.flat ? 0.5 : 10)));
export const loanStart = (p: LoanProduct, income: number): number => nearest1000(Math.min(p.max, income * (p.flat ? 0.5 : 6)));
export const loanQuote = (p: LoanProduct, lender: number, amount: number, months: number) => {
  const fee = p.flat ? p.fee[lender] : Math.round((amount * p.fee[lender]) / 100);
  const emi = p.flat ? amount + fee : emiOf(amount, p.rate[lender], months);
  const interest = p.flat ? 0 : emi * months - amount;
  return {emi, fee, interest, total: p.flat ? amount + fee : emi * months + fee};
};

export const parseUpiQr = (data: string): {pa: string; pn: string; am: number | null; tn: string; mc?: string} | null => {
  if (!/^upi:\/\/pay\?/i.test(data)) {return null;}
  const q: Record<string, string> = {};
  data.slice(data.indexOf('?') + 1).split('&').forEach(kv => {
    const [k, v = ''] = kv.split('=');
    try {q[k] = decodeURIComponent(v.replace(/\+/g, ' '));} catch {q[k] = v;}
  });
  return q.pa ? {pa: q.pa, pn: q.pn || q.pa, am: q.am ? Number(q.am) : null, tn: q.tn || '', mc: q.mc} : null;
};
