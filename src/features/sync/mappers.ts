import {Business, CoinShare, Community, Journey, Preset, Ledger, Loan, Mandate, Notice, NotifCat, Ticket, ProviderStatus, Transaction, TxKind, TxStatus, WalletTxn} from '../../types/models';
import {fmtIndiaDate} from '../../utils/format';
import type {AuthUser} from '../auth/types';
import type {ServerBreakdown, ServerJourney, ServerCommunity, ServerLedgerEntry, ServerLoan, ServerLot, ServerMandate, ServerNotice, ServerOrder, ServerShop, ServerTicket, ServerUser, ServerWallet, ServerWalletEntry} from './types';
import type {WalletState} from '../wallet/types';

const ts = (iso?: string | null): number => {const t = iso ? Date.parse(iso) : NaN; return Number.isFinite(t) ? t : Date.now();};
const KINDS: TxKind[] = ['giftcard', 'offer', 'bill', 'product', 'merchant', 'wallet', 'loan', 'travel'];
const STATUSES: TxStatus[] = ['success', 'refund_pending', 'refunded', 'failed'];
const PROVIDER: ProviderStatus[] = ['pending', 'success', 'failed'];
export const toProvider = (v?: string | null): ProviderStatus | undefined => PROVIDER.find(p => p === v);

export const toUser = (u: ServerUser): AuthUser => ({
  id: u.id, phone: u.phone, name: u.name ?? '', email: u.email ?? '', onboarded: u.onboarded, lang: u.lang === 'hi' ? 'hi' : 'en', interests: u.interests ?? [],
  prefs: u.prefs, kyc: u.kyc === 'full' || u.kyc === 'min' ? u.kyc : 'none', panMasked: u.pan_masked ?? '', referralCode: u.referral_code ?? '',
  recentBrands: u.recent_brands ?? [], testMode: !!u.test_mode, gender: u.gender ?? '', dob: (u.dob ?? '').slice(0, 10),
});

export const toTransaction = (o: ServerOrder): Transaction => {
  // The app treats every UPI payment as a payment to a merchant, also when it starts one.
  const kind = o.kind === 'topup' ? 'wallet' : o.kind === 'upi' ? 'merchant' : KINDS.includes(o.kind as TxKind) ? (o.kind as TxKind) : 'offer';
  const provider = toProvider(o.provider_status);
  return {
    id: o.id, ts: ts(o.at), kind, title: o.title, brand: o.brand || null, amount: o.amount, coins: o.coins, coinsUsed: o.coins_used || undefined,
    status: STATUSES.includes(o.status as TxStatus) ? (o.status as TxStatus) : kind === 'travel' ? 'checking' : 'success', method: o.method, revealed: !!o.revealed,
    ...(provider ? {provider} : {}), ...(o.platform_fee ? {platformFee: o.platform_fee} : {}), ...(o.fee_gst ? {feeGst: o.fee_gst} : {}),
    ...(o.ref ? {ref: o.ref} : {}), ...(o.reason ? {reason: o.reason} : {}), ...(o.code ? {code: o.code} : {}), ...(o.pin ? {pin: o.pin} : {}),
    ...(o.refund_due ? {refundDue: ts(o.refund_due)} : {}), ...(o.has_code ? {hasCode: true} : {}),
  };
};

export const toLedger = (lots: ServerLot[], entries: ServerLedgerEntry[]): Ledger => ({
  lots: lots.map(l => ({id: l.id, amt: l.amount, left: l.left, earned: ts(l.earned_at), exp: ts(l.expires_at), src: l.source})),
  entries: entries.map(e => ({
    // A kind the app does not know (such as a Coin transfer) counts as used when its amount is negative.
    id: e.id, ts: ts(e.at), kind: e.kind === 'burn' || e.kind === 'expire' || e.kind === 'bonus' ? e.kind : e.coins < 0 ? 'burn' : 'earn',
    // The app keeps debits negative. The backend sends the size with the kind.
    coins: e.kind === 'burn' || e.kind === 'expire' || e.coins < 0 ? -Math.abs(e.coins) : Math.abs(e.coins), desc: e.desc, lots: e.lots ?? [],
    ...(e.source === 'community' ? {referral: true as const} : {}),
  })),
});

export const toMandate = (m: ServerMandate): Mandate => ({
  id: m.id, n: m.biller_name || m.purpose, amt: m.amount, on: m.on, next: m.next_debit ? fmtIndiaDate(ts(m.next_debit)) : '',
  ...(m.max_amount ? {max: m.max_amount} : {}), ...(m.method === 'wallet' || m.method === 'upi' ? {method: m.method} : {}),
  ...(m.biller_name ? {biller: m.biller_name} : {}), ...(m.ref ? {ref: m.ref} : {}),
  history: (m.history ?? []).map(h => ({
    ts: ts(h.at), amt: h.amount, ok: h.ok, ...(h.coins ? {coins: h.coins} : {}), ...(h.reason ? {reason: h.reason} : {}), ...(h.order_id ? {orderId: h.order_id} : {}),
  })),
});

export const toBusiness = (s: ServerShop): Business => ({
  name: s.name, cat: s.category, city: s.city, upi: s.upi, views: s.views, orders: s.orders, earn: s.earnings, ts: Date.now(),
  offers: s.offers.map(o => ({id: o.id, prod: o.title, price: o.list_price, disc: o.discount_pct})), link: s.link,
});

const CATS: NotifCat[] = ['offers', 'coins', 'payments', 'auto'];
const SCREENS: Record<string, string> = {
  business: 'Business', orders: 'Orders', order: 'Orders', ledger: 'Ledger', wallet: 'Wallet', card: 'Card', kyc: 'Kyc', auto: 'Tabs', support: 'Help', tickets: 'Tickets', notifications: 'Notifications', hunt: 'Hunt', launch: 'Launch',
};
export const toNotice = (n: ServerNotice): Notice => {
  const t = n.target;
  const screen = t?.screen ? SCREENS[t.screen] ?? undefined : undefined;
  const link = !screen ? undefined
    : screen === 'Tabs' ? {screen, params: {screen: 'Auto'}}
    : screen === 'Launch' ? (t?.ref ? {screen, params: {id: t.ref}} : undefined)
    : t?.ref && (t.screen === 'orders' || t.screen === 'order') ? {screen: 'OrderDetails', params: {id: t.ref}} : {screen};
  return {id: n.id, ts: ts(n.at), cat: CATS.includes(n.cat as NotifCat) ? (n.cat as NotifCat) : 'offers', title: n.title, body: n.body, read: n.read, ...(link ? {link} : {})};
};

export const toTicket = (t: ServerTicket): Ticket => ({id: t.id, ts: ts(t.at), cat: t.category, order: t.order_id, desc: t.desc, status: t.status || 'Open', ...(t.reply ? {reply: t.reply} : {})});

export const toLoan = (l: ServerLoan): Loan => ({name: l.name, amt: l.amount, lender: l.lender, emi: l.emi, tenure: l.tenure, ts: ts(l.at), id: l.id});

export const toWalletTxn = (e: ServerWalletEntry): WalletTxn => ({id: e.id, ts: ts(e.at), title: e.title, amt: e.amount, kind: e.kind});
export const toWallet = (w: ServerWallet, txns: WalletTxn[]): WalletState => ({bal: w.balance, txns, active: w.active, limit: w.limit, addedThisMonth: w.added_this_month});

export const toBreakdown = (b: ServerBreakdown | null): CoinShare[] =>
  (b?.items ?? []).filter(i => !!i.label && Number.isFinite(i.percent)).map(i => ({key: i.key ?? i.label, label: i.label, percent: i.percent}));

const STAGES = ['locked', 'in_progress', 'done'] as const;
export const toJourney = (j: ServerJourney | null): Journey => ({
  milestones: (j?.milestones ?? []).filter(m => !!m.title).map(m => ({id: m.id, title: m.title, status: STAGES.find(x => x === m.status) ?? 'locked'})),
  rollover: j?.rollover?.text ? j.rollover : null, goldTarget: j?.gold?.achievers_target || null,
});

const SEGMENTS: Preset[] = ['active', 'new', 'near', 'silver', 'expiring'];
/** Decides the order of the Home sections. The server's word wins. Until it sends one, the app works it out from the user's own numbers. */
export const toSegment = (sent: string | undefined, u: {coins: number; silver: number; soonCoins: number; paid: boolean}): Preset =>
  SEGMENTS.find(x => x === sent) ?? (!u.paid ? 'new' : u.soonCoins > 0 ? 'expiring' : u.coins >= u.silver ? 'silver' : u.coins >= u.silver * 0.85 ? 'near' : 'active');

export const toCommunity = (c: ServerCommunity): Community => ({
  invited: c.invited ?? 0, active: c.active_this_month ?? 0, coins: c.community_coins ?? 0,
  month: {spending: c.month?.spending ?? 0, autoCoins: c.month?.auto_coins ?? 0, communityCoins: c.month?.community_coins ?? 0, total: c.month?.total_coins ?? 0},
});
