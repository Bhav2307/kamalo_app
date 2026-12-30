import {money} from '../../utils/format';
import {messages} from '../../utils/validators';
import type {OrderItem, Price} from './types';

/** The limits of the KAMALO server. Augmont can have stricter ones, which come back as a message. */
export const TRADE_LIMITS = {minBuy: 1, maxBuy: 5000000, minGrams: 0.0001, maxGrams: 1000};

/** Four decimals, never rounded up. The small addition undoes float errors such as 0.0003 * 10000 = 2.9999999999999996. */
export const cutGrams = (g: number): number => Math.floor(g * 10000 + 1e-6) / 10000;
export const grams = (g: number): string => `${cutGrams(g).toFixed(4).replace(/\.?0+$/, '')} g`;
/** What was typed as a weight: digits, one point (some keyboards have a comma) and at most four decimals. */
export const gramsInput = (v: string): string => /^\d*(\.\d{0,4})?/.exec(v.replace(/,/g, '.').replace(/[^\d.]/g, ''))![0];

/** Estimates for the screen. The server's own figures are in the receipt. */
export const gramsForAmount = (amount: number, price: Price): number => (price.buyWithGst > 0 ? cutGrams(amount / price.buyWithGst) : 0);
export const amountForGrams = (g: number, price: Price): number => Math.round(cutGrams(g) * price.sell * 100) / 100;

export const buyError = (amount: number, balance: number): string | null =>
  !(amount >= TRADE_LIMITS.minBuy) ? `Minimum ${money(TRADE_LIMITS.minBuy)}`
    : amount > TRADE_LIMITS.maxBuy ? `Maximum ${money(TRADE_LIMITS.maxBuy)}`
      : amount > balance ? messages.walletBalance : null;
export const sellError = (g: number, held: number): string | null =>
  !(g >= TRADE_LIMITS.minGrams) ? `Minimum ${grams(TRADE_LIMITS.minGrams)}`
    : g > TRADE_LIMITS.maxGrams ? `Maximum ${grams(TRADE_LIMITS.maxGrams)}`
      : g > held ? `You have ${grams(held)}` : null;

/** The server's limits for one coin order. */
export const MAX_COIN_KINDS = 10;
export const MAX_PER_COIN = 10;
/** Rounded, because 3 × 0.1 is 0.30000000000000004. */
export const orderTotals = (items: OrderItem[]): {gold: number; silver: number; charges: number} => {
  const sum = (of: (i: OrderItem) => number, unit: number) => Math.round(items.reduce((n, i) => n + of(i) * i.quantity, 0) * unit) / unit;
  return {gold: sum(i => (i.metal === 'gold' ? i.grams : 0), 10000), silver: sum(i => (i.metal === 'silver' ? i.grams : 0), 10000), charges: sum(i => i.price, 100)};
};
