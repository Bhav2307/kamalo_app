/** Shapes the KAMALO backend sends (docs/API_SPEC.md of kamalo-backend). Only the fields the app reads are listed. */
export interface ServerOrder {
  id: string; kind: string; title: string; brand: string | null; amount: number; platform_fee?: number; fee_gst?: number; coins: number; coins_used?: number; status: string; method: string;
  /** Recharges and bills only: `pending`, `success` or `failed`. `status` is `success` as soon as the money is taken. */
  provider_status?: string | null;
  revealed?: boolean; at: string; ref?: string; reason?: string; has_code?: boolean; code?: string; pin?: string; refund_due?: string | null; refunded_at?: string | null;
}
export interface ServerBreakdown {total?: number; items?: {key?: string; label: string; coins?: number; percent: number}[]}
export interface ServerJourney {milestones?: {id: string; title: string; status: string}[]; rollover?: {title: string; text: string} | null; gold?: {achievers_target?: number}}
export interface ServerLot {id: string; source: string; amount: number; left: number; earned_at: string; expires_at: string}
export interface ServerLedgerEntry {id: string; kind: string; coins: number; desc: string; at: string; source?: string; lots?: {id: string; used: number}[]}
export interface ServerMandate {
  id: string; purpose: string; amount: number; on: boolean; status: string; next_debit: string | null; history?: {at: string; amount: number; ok: boolean; coins?: number; reason?: string; order_id?: string}[];
  max_amount?: number; method?: string; biller?: string; biller_name?: string; ref?: string;
}
export interface ServerShop {
  name: string; category: string; city: string; upi: string; link?: string; views: number; orders: number; earnings: number;
  offers: {id: string; title: string; list_price: number; discount_pct: number}[];
}
export interface ServerNotice {id: string; cat: string; title: string; body: string; read: boolean; at: string; target?: {screen: string; ref?: string}}
export interface ServerTicket {id: string; category: string; order_id: string; desc: string; status: string; reply?: string; at: string}
export interface ServerLoan {id: string; name: string; lender: string; amount: number; emi: number; tenure: number; at: string}
export interface ServerWallet {active: boolean; balance: number; limit?: number; added_this_month?: number}
export interface ServerWalletEntry {id: string; kind: string; title: string; amount: number; at: string}
export interface ServerCommunity {
  invited: number; active_this_month: number; community_coins: number;
  month: {spending: number; auto_coins: number; community_coins: number; total_coins: number};
}
export interface ServerUser {
  id: string; phone: string; name: string; email: string; onboarded: boolean; lang: string; interests: string[];
  prefs: {offers: boolean; coins: boolean; payments: boolean; auto: boolean}; kyc: string; pan_masked: string; referral_code: string;
  recent_brands: string[]; segment?: string; test_mode: boolean; gender?: string | null; dob?: string | null;
}
