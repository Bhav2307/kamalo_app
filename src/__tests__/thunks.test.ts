import {makeStore} from '../app/store';
import {confirmOtp, requestOtp, submitPan} from '../features/auth/thunks';
import {createMandate} from '../features/auto/thunks';
import {addOffer, openShop} from '../features/business/thunks';
import {applyCard} from '../features/card/thunks';
import {loadHome} from '../features/home/thunks';
import {acceptLoan} from '../features/loans/thunks';
import {pay} from '../features/orders/thunks';
import {redeem} from '../features/rewards/thunks';
import {raiseTicket} from '../features/support/thunks';
import {setFetch} from '../services/apiClient';
import {mockControls, mockFetch} from '../services/mockServer';
import {PayRequest} from '../types/models';
import {balance} from '../utils/rules';

const request: PayRequest = {kind: 'giftcard', title: 'Amazon Gift Card ₹1,000', brand: 'amz', amount: 975, coins: 1500};
const down = async () => ({ok: false, status: 503, json: async () => ({error: 'SERVICE_UNAVAILABLE', message: 'down'})});

beforeEach(() => {
  mockControls.scale = 0;
  mockControls.failPayments = false;
  setFetch(jest.fn(mockFetch));
});

describe('login user', () => {
  it('stores the user the server returns when the OTP is verified', async () => {
    setFetch(async () => ({ok: true, status: 200, json: async () => ({code: 200, status: 'T', data: {
      access_token: 'a', refresh_token: 'r', is_new: false,
      user: {id: 'u1', phone: '9100000009', name: 'Arjun Reddy', email: 'arjun.reddy@example.com', onboarded: true, lang: 'en', interests: ['Fuel'],
        prefs: {offers: true, coins: false, payments: true, auto: true}, kyc: 'full', pan_masked: 'AB•••••08F', referral_code: 'VAGDMTT', recent_brands: ['ele'], demo_state: 'silver', fail_payments: false, test_mode: true},
    }})}));
    const store = makeStore();
    await store.dispatch(confirmOtp({phone: '9100000009', code: '123456'}));
    expect(store.getState().auth).toMatchObject({
      loggedIn: true, token: 'a', userId: 'u1', name: 'Arjun Reddy', email: 'arjun.reddy@example.com', onboarded: true, kyc: 'full',
      panMasked: 'AB•••••08F', referralCode: 'VAGDMTT', interests: ['Fuel'], testMode: true,
    });
    expect(store.getState().auth.prefs.coins).toBe(false);
  });
});

describe('thunks with a mocked fetch', () => {
  it('logs in and keeps the token; refuses 000000', async () => {
    const store = makeStore();
    await store.dispatch(requestOtp('9876543210'));
    await store.dispatch(confirmOtp({phone: '9876543210', code: '000000'}));
    expect(store.getState().auth.loggedIn).toBe(false);
    expect(store.getState().auth.error).toContain('incorrect');
    await store.dispatch(confirmOtp({phone: '9876543210', code: '123456'}));
    expect(store.getState().auth.token).toBeTruthy();
  });
  it('pays with coins: 24,500 becomes 16,300', async () => {
    const store = makeStore();
    await store.dispatch(pay({request, method: 'UPI', useCoins: true, outcome: 'success'}));
    const s = store.getState();
    expect(s.orders.items[0]).toMatchObject({status: 'success', amount: 878, coinsUsed: 9700});
    expect(balance(s.rewards.ledger)).toBe(16300);
  });
  it('a failed payment keeps the coins and waits for a refund', async () => {
    const store = makeStore();
    await store.dispatch(pay({request, method: 'UPI', useCoins: true, outcome: 'failure'}));
    expect(store.getState().orders.items[0].status).toBe('refund_pending');
    expect(balance(store.getState().rewards.ledger)).toBe(24500);
  });
  it('cannot pay twice at the same time', async () => {
    const store = makeStore();
    const before = store.getState().orders.items.length;
    const a = store.dispatch(pay({request, method: 'UPI', useCoins: false, outcome: 'success'}));
    const b = store.dispatch(pay({request, method: 'UPI', useCoins: false, outcome: 'success'}));
    const [, second] = await Promise.all([a, b]);
    expect(pay.rejected.match(second)).toBe(true);
    expect(store.getState().orders.items).toHaveLength(before + 1);
  });
  it('refuses a wallet payment above the balance', async () => {
    const store = makeStore();
    const res = await store.dispatch(pay({request: {...request, amount: 5000}, method: 'KAMALO Wallet', useCoins: false, outcome: 'success'}));
    expect(pay.rejected.match(res)).toBe(true);
  });
  it('covers home, voucher, PAN, mandate, card, loan, shop and ticket', async () => {
    const store = makeStore();
    await store.dispatch(loadHome());
    await store.dispatch(redeem({brand: 'amz', value: 100}));
    await store.dispatch(submitPan({pan: 'abcde1234f', dob: '1990-01-15'}));
    await store.dispatch(createMandate({purpose: 'Rent', amount: 15000}));
    await store.dispatch(applyCard());
    await store.dispatch(acceptLoan({key: 'personal', loan: {name: 'Personal Loan', amt: 270000, lender: 'L', emi: 24179, tenure: 12, ts: 1}}));
    await store.dispatch(openShop({name: 'N', cat: 'Grocery', city: '', prod: 'P', price: 499, disc: 10, upi: 'a@upi'}));
    await store.dispatch(addOffer({prod: 'Q', price: 299}));
    await store.dispatch(raiseTicket({cat: 'Gift cards', order: '', desc: 'something is wrong'}));
    const s = store.getState();
    expect(s.home.status).toBe('ready');
    expect(balance(s.rewards.ledger)).toBe(14500);
    expect(s.auth).toMatchObject({kyc: 'min', pan: 'ABCDE1234F'});
    expect(s.auto.mandates[0].n).toBe('Rent');
    expect(s.card.status).toBe('active');
    expect(s.loans.items).toHaveLength(1);
    expect(s.business.shop!.offers).toHaveLength(2);
    expect(s.support.tickets[0].id).toMatch(/^TKT\d{6}$/);
  });
  it('turns a server error into a rejected state', async () => {
    setFetch(down);
    const store = makeStore();
    await store.dispatch(loadHome());
    await store.dispatch(applyCard());
    await store.dispatch(raiseTicket({cat: 'x', order: '', desc: 'y'}));
    expect([store.getState().home.status, store.getState().card.request, store.getState().support.status]).toEqual(['error', 'error', 'error']);
  });
});
