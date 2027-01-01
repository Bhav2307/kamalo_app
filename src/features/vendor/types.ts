export type VendorKyc = 'not_started' | 'submitted' | 'verified' | 'rejected';
/** What everyone can see of a shop. */
export interface Vendor {id: string; name: string; category: string; city: string; state: string; description: string; delivery: boolean; paused: boolean}
/** `extraGst` is the GST charged on top of the commission. Null when the commission already contains it. */
export interface Settlement {id: string; gross: number; commission: number; extraGst: number | null; net: number; status: string; at: string}
/** The shop receives `amount` less `tds`. `reason` says why it was rejected. */
export interface Withdrawal {id: string; amount: number; tds: number; status: string; utr: string; reason: string; at: string}
/** The user's own shop. `commissionPct` is what the shop pays KAMALO. */
export interface MyVendor extends Vendor {commissionPct: number; balance: number; kyc: VendorKyc; kycNote: string; settlements: Settlement[]; withdrawals: Withdrawal[]}
export interface VendorInput {name: string; owner_name: string; category: string; city: string; state?: string; address?: string; /** The commission, not a discount for customers. */ discount_pct: number; referral_code?: string}
/** A scanned KAMALO code. */
export interface KamaloPayee {type: string; id: string; name: string; phone: string; active: boolean; amount: number | null}
