export type Preset = 'active' | 'new' | 'near' | 'silver' | 'expiring';
export type KycLevel = 'none' | 'min' | 'full';
export type Lang = 'en' | 'hi';
export type LedgerKind = 'earn' | 'bonus' | 'burn' | 'expire';
export type TxKind = 'giftcard' | 'offer' | 'bill' | 'product' | 'merchant' | 'wallet' | 'loan' | 'travel';
/** `checking` is a travel order whose status this app does not know. It must not look paid. */
export type TxStatus = 'success' | 'refund_pending' | 'refunded' | 'failed' | 'checking';
/** What the operator or biller did with a recharge or bill. The payment itself has its own status. */
export type ProviderStatus = 'pending' | 'success' | 'failed';
export type NotifCat = 'offers' | 'coins' | 'payments' | 'auto';
export type PayMethod = 'UPI' | 'KAMALO Wallet' | 'Card' | 'Netbanking';

export interface Lot { id: string; amt: number; left: number; earned: number; exp: number; src: string }
export interface LedgerEntry { id: string; ts: number; kind: LedgerKind; coins: number; desc: string; lots: {id: string; used: number}[]; /** The Coins came from people the user invited. */ referral?: true }
export interface Ledger { lots: Lot[]; entries: LedgerEntry[] }

export interface Transaction {
  id: string; ts: number; kind: TxKind; title: string; brand: string | null; amount: number; coins: number;
  platformFee?: number; feeGst?: number; coinsUsed?: number; status: TxStatus; provider?: ProviderStatus; method: string; code?: string; pin?: string; revealed?: boolean; ref?: string; reason?: string; refundDue?: number; hasCode?: boolean;
}
export interface LinkTarget { screen: string; params?: object }
export interface Notice { id: string; ts: number; cat: NotifCat; title: string; body: string; read: boolean; link?: LinkTarget }
export type AutoMethod = 'wallet' | 'upi';
export interface Debit { ts: number; amt: number; ok: boolean; coins?: number; /** Why it failed. */ reason?: string; orderId?: string }
export interface Mandate {
  id: string; n: string; amt: number; on: boolean; next: string; history: Debit[];
  /** The highest single debit. */ max?: number; method?: AutoMethod; biller?: string; ref?: string;
}
export interface WalletTxn { id: string; ts: number; title: string; amt: number; /** Missing on entries saved by an older version of the app. */ kind?: string }
export interface Loan { name: string; amt: number; lender: string; emi: number; tenure: number; ts: number; /** The lender's reference, from the server. */ id?: string }
export interface Ticket { id: string; ts: number; cat: string; order: string; desc: string; status: string; reply?: string }
export interface ShopOffer { id?: string; prod: string; price: number; disc: number }
export interface Business { name: string; cat: string; city: string; upi: string; offers: ShopOffer[]; views: number; orders: number; earn: number; ts: number; link?: string }
export interface Community { invited: number; active: number; coins: number; month: {spending: number; autoCoins: number; communityCoins: number; total: number} }
/** Where the user's Coins came from (GET /v1/rewards/breakdown). */
export interface CoinShare { key: string; label: string; percent: number }
/** GET /v1/rewards/journey */
export interface Journey { milestones: {id: string; title: string; status: 'locked' | 'in_progress' | 'done'}[]; rollover: {title: string; text: string} | null; goldTarget: number | null }
export interface Payee { pa: string; pn: string; mc?: string }

export interface Offer { id: string; spend: number; save: number; coins: number; cta: string; gc?: boolean; partner?: boolean; /** ISO date. */ validTill?: string }
export interface Booster { id: string; mult: string; title: string; spend: number; coins: number; save: number; cta: string; ends: number; /** The server's own id, sent back at payment. */ sid?: string }
export interface Product { /** The server's code. */ id?: string; /** A signed link, which expires after an hour. */ image?: string | null; /** The name of a drawing, for a product without a photo. */ art?: string; sub?: string; n: string; p: number; m: number; c: number; cat: string; /** Server text, e.g. "In 2 days · free". Empty = not shown. */ delivery?: string }
export interface Merchant { n: string; c: string; d: string; save: number; coins: number; /** Spend the saving is quoted on. */ minSpend?: number }

/** What a checkout screen is asked to charge. */
export interface PayRequest {
  kind: TxKind | 'voucher' | 'walletAdd' | 'kycFee';
  title: string; brand: string | null; amount: number; coins: number;
  noCoins?: boolean; payee?: Payee; /** Shown next to the title. */ picture?: {image?: string | null; art?: string};
  /** What the server should sell. It works out the price from this. */
  server: {purpose: string; [key: string]: unknown};
}
