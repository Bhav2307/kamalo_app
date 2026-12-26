import {addLot, balance, burn, coinDiscount, emiOf, emptyLedger, expire, hasSilver, loanQuote, parseUpiQr, upiCoins, DAY} from '../utils/rules';
import {LOANS} from '../data/catalog';
import {seedLedger} from '../data/seed';
import {addMoneyError, isPan, upiAmountError} from '../utils/validators';
import {inr} from '../utils/format';

const now = Date.now();

describe('coin ledger', () => {
  it('uses the lot that expires first', () => {
    let l = addLot(emptyLedger(), 100, 'new', now - DAY);
    l = addLot(l, 50, 'old', now - 80 * DAY);
    l = burn(l, 70, 'spend', now);
    expect(l.lots.find(x => x.src === 'old')!.left).toBe(0);
    expect(l.lots.find(x => x.src === 'new')!.left).toBe(80);
    expect(balance(l, now)).toBe(80);
  });
  it('does not go below zero', () => {
    const l = addLot(emptyLedger(), 10, 'a', now);
    expect(burn(l, 11, 'x', now)).toBe(l);
  });
  it('expires a lot after 90 days', () => {
    const l = expire(addLot(emptyLedger(), 10, 'a', now - 91 * DAY), now);
    expect(balance(l, now)).toBe(0);
    expect(l.entries[0].kind).toBe('expire');
  });
  it.each([['active', 24500], ['new', 1000], ['near', 26800], ['silver', 42500], ['expiring', 18200]] as const)('seeds the %s balance', (p, coins) => {
    expect(balance(seedLedger(p))).toBe(coins);
  });
});

describe('money rules', () => {
  it('limits coins to 10% of the amount', () => {
    expect(coinDiscount(975, 24500)).toBe(97);
    expect(coinDiscount(975, 500)).toBe(5);
  });
  it('matches the documented loan example', () => {
    const q = loanQuote(LOANS[1], 0, 270000, 12);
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
