import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {BANKS, HERO, LOANS, OFFERS, PLANS} from '../data/catalog';
import {confirmOtp, requestOtp, submitPan} from '../features/auth/thunks';
import {createMandate} from '../features/auto/thunks';
import {addOffer, openShop} from '../features/business/thunks';
import {getPrepaidCard} from '../features/card/thunks';
import {loadHome} from '../features/home/thunks';
import {acceptLoan} from '../features/loans/thunks';
import {pay, resumePayments} from '../features/orders/thunks';
import {redeem} from '../features/rewards/thunks';
import {raiseTicket} from '../features/support/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {PayRequest} from '../types/models';
import {messages} from '../utils/validators';

const request: PayRequest = {kind: 'giftcard', title: 'Amazon Gift Card ₹1,000', brand: 'amz', amount: 975, coins: 1500, server: {purpose: 'offer', offer: 'amz'}};
let backend: ReturnType<typeof createBackend>;
const confirms = () => backend.seen.filter(c => c.path === '/v1/payments/confirm').length;
const signedIn = async () => {
  const store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  await store.dispatch(syncFromServer());
  return store;
};
beforeEach(() => {backend = createBackend(); setFetch(backend.fetch);});
afterAll(() => {setFetch(null); setTokenProvider(() => null);});

describe('login', () => {
  it('refuses a wrong code and keeps the user the server returns for the right one', async () => {
    const store = makeStore();
    await store.dispatch(requestOtp('9876543210'));
    await store.dispatch(confirmOtp({phone: '9876543210', code: '000000'}));
    expect(store.getState().auth).toMatchObject({loggedIn: false, error: 'The code is incorrect'});
    await store.dispatch(confirmOtp({phone: '9876543210', code: '123456'}));
    expect(store.getState().auth).toMatchObject({loggedIn: true, token: 'a', name: 'Test User', kyc: 'full', testMode: false});
  });
});

describe('payment', () => {
  it('shows the order and Coins the server confirmed', async () => {
    const store = await signedIn();
    const res = await store.dispatch(pay({request, method: 'UPI', useCoins: true}));
    expect(res.payload).toEqual({txId: 'TX1', ok: true, amount: 975, coins: 1500});
    expect(backend.seen.find(c => c.path === '/v1/payments/intents')!.body).toMatchObject({purpose: 'offer', offer: 'amz', method: 'upi', use_coins: true});
  });
  it('cannot run twice at the same time', async () => {
    const store = await signedIn();
    const [first, second] = await Promise.all([1, 2].map(() => store.dispatch(pay({request, method: 'UPI', useCoins: false}))));
    expect([pay.fulfilled.match(first), pay.rejected.match(second)]).toEqual([true, true]);
    expect(confirms()).toBe(1);
  });
  it('refuses a wallet payment above the balance before calling the server', async () => {
    const store = await signedIn();
    const res = await store.dispatch(pay({request: {...request, amount: 5000}, method: 'KAMALO Wallet', useCoins: false}));
    expect(pay.rejected.match(res) && res.error.message).toBe(messages.walletLow);
    expect(confirms()).toBe(0);
  });
  it('does not call a lost answer a failure', async () => {
    const store = await signedIn();
    backend.answers['POST /v1/payments/confirm'] = () => [503, {}, 'down'];
    const res = await store.dispatch(pay({request, method: 'UPI', useCoins: false}));
    expect(pay.rejected.match(res) && res.error.message).toBe(messages.payUnknown);
    backend.answers['POST /v1/payments/confirm'] = () => {throw new Error('offline');};
    const again = await store.dispatch(pay({request, method: 'UPI', useCoins: false}));
    expect(pay.rejected.match(again) && again.error.message).toBe(messages.payUnknown);
    expect(store.getState().orders.items).toEqual([]);
  });
  const checkout = require('react-native-razorpay').default.open as jest.Mock;
  const withRazorpay = () => {
    const start = backend.answers['POST /v1/payments/intents'];
    backend.answers['POST /v1/payments/intents'] = b => {start(b); return [201, {intent_id: 'PI1', amount: 975, payable: 975, platform_fee: 14.63, fee_gst: 2.63, total: 992.26, razorpay: {key_id: 'rzp_test_x', order_id: 'order_x', amount: 99226, currency: 'INR'}}];};
  };
  const lastConfirm = () => backend.seen.filter(c => c.path === '/v1/payments/confirm').pop()!.body;
  it('opens Razorpay with the server order and confirms with what checkout returns', async () => {
    const store = await signedIn();
    withRazorpay();
    const res = await store.dispatch(pay({request, method: 'UPI', useCoins: false}));
    expect(checkout).toHaveBeenLastCalledWith(expect.objectContaining({key: 'rzp_test_x', order_id: 'order_x', amount: 99226, currency: 'INR'}));
    expect(lastConfirm()).toEqual({intent_id: 'PI1', razorpay_payment_id: 'pay_test', razorpay_signature: 'sig_test'});
    expect(res.payload).toMatchObject({ok: true, amount: 992.26});
    expect(store.getState().orders.pending).toEqual([]);
  });
  it('charges nothing when the total is not the one the user saw', async () => {
    const store = await signedIn();
    withRazorpay();
    checkout.mockClear();
    const res = await store.dispatch(pay({request, method: 'UPI', useCoins: false, approvedTotal: 975}));
    expect(res.payload).toEqual({review: {amount: 975, payable: 975, platformFee: 14.63, feeGst: 2.63, total: 992.26}});
    expect(checkout).not.toHaveBeenCalled();
    expect(confirms()).toBe(0);
  });
  it('does not confirm when checkout is closed', async () => {
    const store = await signedIn();
    withRazorpay();
    checkout.mockRejectedValueOnce({code: 0});
    const res = await store.dispatch(pay({request, method: 'UPI', useCoins: false}));
    expect(pay.rejected.match(res) && res.error.name).toBe('PayCancelled');
    expect(confirms()).toBe(0);
  });
  it('asks again while the server says the payment is not complete', async () => {
    const store = await signedIn();
    withRazorpay();
    const good = backend.answers['POST /v1/payments/confirm'];
    let calls = 0;
    backend.answers['POST /v1/payments/confirm'] = b => (++calls === 1 ? [409, {}, 'Payment not complete yet'] : good(b));
    const res = await store.dispatch(pay({request, method: 'UPI', useCoins: false}));
    expect(calls).toBe(2);
    expect(res.payload).toMatchObject({ok: true});
  });
  it('keeps an unconfirmed payment and finishes it later', async () => {
    const store = await signedIn();
    withRazorpay();
    const good = backend.answers['POST /v1/payments/confirm'];
    backend.answers['POST /v1/payments/confirm'] = () => [503, {}, 'down'];
    await store.dispatch(pay({request, method: 'UPI', useCoins: false}));
    expect(store.getState().orders.pending).toEqual([{intentId: 'PI1', razorpay_payment_id: 'pay_test', razorpay_signature: 'sig_test'}]);
    backend.answers['POST /v1/payments/confirm'] = good;
    await store.dispatch(resumePayments());
    expect(lastConfirm()).toMatchObject({intent_id: 'PI1', razorpay_payment_id: 'pay_test'});
    expect(store.getState().orders.pending).toEqual([]);
    expect(store.getState().orders.items).toHaveLength(1);
  });
  it('makes nothing up when the payment cannot start', async () => {
    const store = await signedIn();
    backend.answers['POST /v1/payments/intents'] = () => [422, {}, 'Offer has ended'];
    const res = await store.dispatch(pay({request, method: 'UPI', useCoins: false}));
    expect(pay.rejected.match(res) && res.error.message).toBe('Offer has ended');
    expect(store.getState().orders.items).toEqual([]);
  });
});

describe('recharge plans', () => {
  it('reads the plans from {items} and still loads the rest of the catalogue', async () => {
    const store = await signedIn();
    [PLANS, BANKS, LOANS, HERO].forEach(l => l.splice(0, l.length));
    await store.dispatch(loadHome());
    expect(store.getState().home.status).toBe('ready');
    expect(PLANS).toEqual([{price: 299, text: '28 days · 1.5 GB/day', popular: true, coins: 150}, {price: 719, text: '84 days · 2 GB/day', coins: 360}]);
    // These are filled after the plans, so a crash there left them empty.
    expect([BANKS.length, LOANS.length, HERO.length]).toEqual([1, 1, 1]);
  });
  it("sends the server's own code of the chosen plan", async () => {
    const store = await signedIn();
    await store.dispatch(pay({request: {kind: 'bill', title: 'Recharge', brand: null, amount: 299, coins: 150, server: {purpose: 'recharge', number: '9876543210', operatorName: 'Operator', planPrice: 299}}, method: 'UPI', useCoins: false}));
    expect(backend.seen.find(c => c.path === '/v1/payments/intents')!.body).toMatchObject({purpose: 'recharge', operator: 'o1', plan: 'PLAN_A'});
  });
});

describe('other actions', () => {
  it('covers home, voucher, PAN, mandate, card, loan, shop and ticket', async () => {
    const store = await signedIn();
    await store.dispatch(loadHome());
    const voucher = await store.dispatch(redeem({brand: 'amz', value: 100}));
    await store.dispatch(submitPan({pan: 'abcde1234f', dob: '1990-01-15'}));
    await store.dispatch(createMandate({purpose: 'Rent', amount: 15000}));
    await store.dispatch(getPrepaidCard());
    const loan = await store.dispatch(acceptLoan({key: 'personal', loan: {name: 'Personal Loan', amt: 270000, lender: 'L', emi: 24179, tenure: 12, ts: 1}, app: {income: 50000, employment: 'Salaried', lender: 'A', otp: '123456'}}));
    await store.dispatch(openShop({name: 'N', cat: 'Grocery', city: '', prod: 'P', price: 499, disc: 10, upi: 'a@upi'}));
    await store.dispatch(addOffer({prod: 'Q', price: 299}));
    await store.dispatch(raiseTicket({cat: 'Gift cards', order: '', desc: 'something is wrong'}));
    const s = store.getState();
    expect(s.home.status).toBe('ready');
    expect(OFFERS).toHaveLength(3);
    expect(voucher.payload).toBe('TX1');
    expect(backend.seen.find(c => c.path === '/v1/rewards/redeem')!.body).toMatchObject({brand: 'amazon', value: 100});
    expect(s.auth.kyc).toBe('min');
    expect(s.auto.mandates[0].id).toBe('UM2');
    expect(s.card).toEqual({home: {registered: true, card: {status: 'ACTIVE', last4: '0001'}}});
    expect(acceptLoan.fulfilled.match(loan) && loan.payload.id).toBe('LN1');
    expect(s.business.shop!.offers).toHaveLength(2);
    expect(s.support.tickets[0].id).toBe('TKT1');
  });
  it('turns a server error into a rejected state', async () => {
    setFetch(async () => ({ok: false, status: 503, json: async () => ({error: 'SERVICE_UNAVAILABLE', message: 'down'})}));
    const store = makeStore();
    await store.dispatch(loadHome());
    const card = await store.dispatch(getPrepaidCard());
    await store.dispatch(raiseTicket({cat: 'x', order: '', desc: 'y'}));
    expect([store.getState().home.status, store.getState().support.status]).toEqual(['error', 'error']);
    expect(getPrepaidCard.rejected.match(card) && card.error.message).toBe('down');
  });
});
