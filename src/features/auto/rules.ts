import {APP_SETTINGS, Biller, BILLERS} from '../../data/catalog';
import {inr} from '../../utils/format';
import {mandateMax} from '../../utils/rules';

/** The server refuses AutoPay for these, whatever form they are paid with. */
const REFUSED = ['Mobile', 'DTH'];
export const canAutoPay = (category: string, biller: Biller): boolean => biller.payBy === 'bill' && !REFUSED.includes(category);
export const autoBillers = (): {category: string; items: Biller[]}[] =>
  Object.entries(BILLERS).map(([category, list]) => ({category, items: list.filter(b => canAutoPay(category, b))})).filter(g => g.items.length > 0);

/** The monthly amount for a bill: whole rupees, and not under the lowest amount. */
export const autoAmount = (bill: number): number => Math.max(APP_SETTINGS.autoLimits.min, Math.ceil(bill));
export const autoAmountError = (amount: number): string | null => {
  const {min, max} = APP_SETTINGS.autoLimits;
  return Number.isInteger(amount) && amount >= min && amount <= max ? null : `Enter an amount from ${inr(min)} to ${inr(max)}`;
};
export const autoLimitError = (limit: number, amount: number): string | null => {
  const highest = mandateMax(APP_SETTINGS.autoLimits.max);
  return !(limit >= amount) ? `The limit cannot be less than ${inr(amount)}` : limit > highest ? `The limit cannot be more than ${inr(highest)}` : null;
};
