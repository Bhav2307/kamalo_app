import {balance, coinDiscount, emiOf, hasSilver, loanQuote, parseUpiQr, planBurn, upiCoins, DAY} from '../utils/rules';
import {addMoneyError, isPan, upiAmountError} from '../utils/validators';
import {inr} from '../utils/format';

const now = Date.now();

describe('coin ledger', () => {
  const lot = (id: string, left: number, exp: number) => ({id, amt: left, left, earned: now, exp, src: id});
  const ledger = {entries: [], lots: [lot('new', 100, now + 89 * DAY), lot('old', 50, now + 10 * DAY), lot('expired', 30, now - DAY)]};
  it('plans to use the lot that expires first, and never an expired one', () => {
    expect(planBurn(ledger, 70, now)!.map(p => [p.lot.id, p.used])).toEqual([['old', 50], ['new', 20]]);
    expect(planBurn(ledger, 151, now)).toBeNull();
  });
  it('does not count expired Coins', () => {expect(balance(ledger, now)).toBe(150);});
});

describe('money rules', () => {
  it('limits coins to 10% of the amount', () => {
    expect(coinDiscount(975, 24500)).toBe(97);
    expect(coinDiscount(975, 500)).toBe(5);
  });
  it('matches the documented loan example', () => {
    const q = loanQuote({key: 'personal', name: 'Personal Loan', hint: '', min: 10000, max: 1000000, rate: [13.5], fee: [1.5], tenures: [12], kyc: 'full'}, 0, 270000, 12);
    expect([q.emi, q.fee, q.interest, q.total]).toEqual([24179, 4050, 20148, 294198]);
    expect(emiOf(1200, 0, 12)).toBe(100);
  });
  it('gives 0.5 and 0.2 coins per rupee for UPI', () => {
    expect([upiCoins(100, true), upiCoins(100, false)]).toEqual([50, 20]);
  });
  it('keeps Silver only while the balance is 30,000 or more', () => {
    expect([hasSilver(29999), hasSilver(30000)]).toEqual([false, true]);
  });
  it('reads a UPI QR and ignores other text', () => {
    expect(parseUpiQr('upi://pay?pa=a@upi&pn=Test%20Store&am=10')).toMatchObject({pa: 'a@upi', pn: 'Test Store', am: 10});
    expect(parseUpiQr('https://example.com')).toBeNull();
  });
  it('validates input like the original', () => {
    expect(isPan('abcde1234f')).toBe(true);
    expect(addMoneyError(9, 'full')).toBe('Minimum ₹10');
    expect(addMoneyError(10001, 'min')).toContain('Minimum KYC');
    expect(upiAmountError(100001)).toContain('1,00,000');
    expect(inr(1234567)).toBe('₹12,34,567');
  });
});
