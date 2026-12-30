export type Metal = 'gold' | 'silver';
export type Side = 'buy' | 'sell';

/** Grams held. `kycStatus` is Augmont's own check, not the KYC of the app. */
export interface GoldHome {registered: boolean; kycStatus: string; gold: number; silver: number}
/** Rupees per gram. */
export interface Price {buy: number; buyWithGst: number; buyGst: number; sell: number}
/** A buy or sell must send the `blockId` of the price the user saw. */
export interface Rates {blockId: string; /** In the time of the phone, in milliseconds. */ validTill: number; gold: Price; silver: Price}

/** `status` is SUCCESS, PENDING, FAILED or CANCELLED. */
export interface Trade {id: string; side: Side; metal: Metal; grams: number; amount: number; rate: number; status: string; ts: number | null}
/** A buy is made in rupees, a sale in grams. */
export type TradeInput = {metal: Metal; blockId: string} & ({side: 'buy'; amount: number} | {side: 'sell'; grams: number});
/** A trade without a final answer. Its id is sent again, so it is never made twice. `tradeId` is known once the server has it. */
export type OpenTrade = TradeInput & {requestId: string; tradeId?: string};

export interface GoldCoin {sku: string; name: string; metal: Metal; grams: number; purity: string; /** Making and delivery, in rupees. */ price: number; image: string | null}
export type OrderItem = GoldCoin & {quantity: number};
export interface AddressInput {name: string; phone?: string; email?: string; address: string; pincode: string}
export interface Address {id: string; name: string; phone: string; address: string; pincode: string}
export interface CoinOrderInput {addressId: string; items: {sku: string; quantity: number}[]}
export interface OpenCoinOrder extends CoinOrderInput {requestId: string; orderId?: string}
export interface CoinOrder {
  id: string; status: string; items: OrderItem[]; gold: number; silver: number; charges: number;
  address: Omit<Address, 'id'> | null; courier: string | null; tracking: string | null; ts: number | null;
}

/**
 * DONE: made. PENDING: not known yet, so do not start another. FAILED: the server tried and it did not work; money is back.
 * REFUSED: nothing was made. `code` says why, when it is known (see `refusalCode`).
 */
export interface Outcome<T> {status: 'DONE' | 'PENDING' | 'FAILED' | 'REFUSED'; item?: T; code?: string; message?: string}

export interface DigitalGoldState {
  /** Missing until the server has sent it. */ home?: GoldHome; rates?: Rates; openTrade?: OpenTrade; openOrder?: OpenCoinOrder;
  /** Coins picked but not ordered yet: how many of each sku. */ cart?: Record<string, number>;
}
