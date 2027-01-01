/** A stand-in for the KAMALO backend, for tests only. It answers in the envelope and shapes of the real one. */
const DAY = 86400000;
const iso = (d = 0) => new Date(Date.now() + d * DAY).toISOString();
type Reply = [number, unknown, string?];
type Handler = (body: any) => Reply;

export const createBackend = ({onboarded = true} = {}) => {
  const seen: {method: string; path: string; body: any}[] = [];
  const offer = (id: string, brand: string, category: string, spend: number, save: number, coins: number, giftcard = false) => ({id, brand, category, spend, save, coins, giftcard, sponsored: false, letter: brand[0], cta: 'BUY'});
  const offers = [offer('amz', 'Amazon', 'Shopping', 1000, 25, 1500, true), offer('hp', 'HP Pay', 'Fuel', 2000, 20, 2000), offer('blk', 'Blinkit', 'Groceries', 500, 30, 700)];
  const user = {id: 'u1', phone: '9876543210', name: onboarded ? 'Test User' : '', email: '', onboarded, lang: 'en', interests: [] as string[], prefs: {offers: true, coins: true, payments: true, auto: true},
    kyc: onboarded ? 'full' : 'none', pan_masked: '', referral_code: 'ABC', recent_brands: ['hp'], test_mode: false};
  const lots: object[] = onboarded ? [{id: 'L1', source: 'HP Pay', amount: 24500, left: 24500, earned_at: iso(), expires_at: iso(60)}] : [];
  const mandates = [{id: 'UM1', purpose: 'Rent', amount: 15000, on: true, status: 'ACTIVE', next_debit: iso(5), history: []}];
  const orders: any[] = [];
  let shop: any = null;
  let intent: any = null;
  /** The answer of GET /hunt for a new user. Tests change it to play a day. */
  const hunt: any = {
    enabled: true, min_amount: 50,
    daily_goal: {completed: 1, total: 5, done: false, reward_coins: 3000, rewarded: false, steps: [
      {id: 'signin', title: 'Sign in', done: true}, {id: 'txn', title: 'Make 1 transaction', done: false}, {id: 'coins', title: 'Earn 500 Coins', done: false},
      {id: 'invite', title: 'Refer 1 friend', done: false}, {id: 'booster', title: 'Use one Booster', done: false}]},
    spin: {status: 'free', payments_today: 0, payments_needed: 2, free_left: 1, slices: [{label: 'Better luck next time', coins: 0, color: '#9E9E9E'}, {label: '50 Coins', coins: 50, color: '#4CAF50'}]},
    cards: [], clue: null,
    week: {days: [28, 29, 30, 31].map(d => ({date: `2026-12-${d}`, paid: false})).concat([1, 2, 3].map(d => ({date: `2027-01-0${d}`, paid: false}))), paid_days: 0, goal: 5, reward_coins: 500, done: false},
    squad: {paid_friends: 0, goal: 3, reward_coins: 1000, done: false}, streak: {count: 0, max: 0, done_today: false},
  };
  const order = (o: object) => ({id: `TX${orders.length + 1}`, kind: 'giftcard', title: 'Amazon Gift Card', brand: 'amz', amount: 975, coins: 1500, coins_used: 0, status: 'success', method: 'UPI', revealed: false, has_code: true, at: iso(), ...o});
  const list = (items: unknown[]): Handler => () => [200, {items}];

  const answers: Record<string, Handler> = {
    'POST /v1/auth/otp/send': () => [200, {request_id: 'RQ1', expires_in: 300}],
    'POST /v1/auth/otp/verify': b => (b.otp === '123456' ? [200, {access_token: 'a', refresh_token: 'r', is_new: !user.onboarded, user}] : [401, {}, 'The code is incorrect']),
    'POST /v1/auth/logout': () => [200, {}],
    'POST /v1/profile/onboarding': b => {Object.assign(user, b, {onboarded: true}); lots.push({id: 'LW', source: 'Welcome', amount: 1000, left: 1000, earned_at: iso(), expires_at: iso(90)}); return [200, {user}];},
    'GET /v1/profile': () => [200, {user, wallet_balance: 1250}],
    'GET /v1/hunt': () => [200, hunt],
    'POST /v1/hunt/spin': () => {hunt.spin = {...hunt.spin, status: 'locked', free_left: 0}; return [200, {id: 'HRE1', type: 'spin', coins: 0, slice: 0, label: 'Better luck next time', free: true}];},
    'POST /v1/hunt/rewards/HRC1/open': () => {hunt.cards = []; return [200, {id: 'HRC1', type: 'scratch', status: 'claimed', coins: 30,
      clue: {text: 'Pay a bill or do a recharge', screen: 'bills', alternate: {text: 'Pay at a shop near you', screen: 'shops'}, expires_at: iso(2)}}, 'You won 30 Coins'];},
    'GET /v1/hunt/rewards': () => [200, {items: [{id: 'HRC0', type: 'scratch', status: 'claimed', coins: 40, claimed_at: iso(-1)}]}],
    'GET /v1/hunt/leaderboard': () => [200, {items: [{rank: 1, name: 'Asha', coins: 900}, {rank: 2, name: 'Test User', coins: 300, me: true}]}],
    'GET /v1/hunt/paths': () => [200, {enabled: false}],
    'GET /v1/profile/referral': () => [200, {code: 'ABC', joined: 2, links: [{title: 'l', url: 'https://kamalo.test/j/ABC'}]}],
    'GET /v1/rewards/balance': () => [200, {gold: {earn: 0, silver_achievers: 0}, streak: {count: 2}}],
    'GET /v1/rewards/lots': () => [200, lots],
    'GET /v1/rewards/ledger': () => [200, []],
    'GET /v1/orders/transactions': () => [200, {items: orders}],
    'GET /v1/wallet': () => [200, {active: true, balance: 1250, people: [{id: 'p1', name: 'Asha'}]}],
    'GET /v1/wallet/passbook': () => [200, []],
    'GET /v1/upi/mandates': () => [200, {items: mandates}],
    'GET /v1/upi/recent': () => [200, []],
    'GET /v1/notifications': list([]),
    'GET /v1/support/tickets': () => [200, []],
    'GET /v1/lending/products': () => [200, {loans: []}],
    'GET /v1/merchants/me': () => [200, shop],
    'GET /v1/payments/methods': list([{id: 'upi', label: 'UPI'}, {id: 'wallet', label: 'KAMALO Wallet'}, {id: 'netbanking', label: 'Netbanking'}]),
    'GET /v1/home/banners': list([{id: 'b1', kicker: 'k', title: 'Fuel', action: 'offer:hp'}]),
    'GET /v1/offers': list(offers),
    'GET /v1/offers/boosters': list([{id: 'grocery', title: '3X Groceries', multiplier: '3X', spend: 500, save: 30, coins: 2100, ends_in_days: 2, cta: 'GO', offer: offers[2]}]),
    'GET /v1/catalog/giftcards': list([{id: 'amazon', offer_id: 'amz', denominations: [100, 500]}]),
    'GET /v1/catalog/products': list([{id: 'pr1', name: 'Kettle', category: 'Electronics', price: 900, old_price: 1500, coins: 450}]),
    'GET /v1/catalog/merchants': list([{id: 'm1', name: 'Corner Store', category: 'Grocery', distance_km: 0.4, save: 20, coins: 300}]),
    'GET /v1/catalog/categories': () => [200, {shop: ['Hot', 'Fuel'], mart: ['Deals', 'Electronics', 'Local'], synonyms: {}}],
    'GET /v1/bbps/billers': () => [200, {categories: ['Electricity', 'Mobile'], billers: [{code: 'e1', name: 'City Power', category: 'Electricity'}, {code: 'o1', name: 'Operator', category: 'Mobile'}]}],
    'GET /v1/bbps/plans': list([{code: 'PLAN_A', price: 299, days: 28, data: '1.5 GB/day', popular: true, coins: 150}, {code: 'PLAN_B', price: 719, days: 84, data: '2 GB/day', popular: false, coins: 360}]),
    'GET /v1/config': () => [200, {interests: ['Fuel', 'Food', 'Bills'], banks: ['Bank One'],
      welcome_offer: {offer_id: 'amz', denomination: 1000, save: 50, coins: 2000}}],
    'GET /v1/home/content': () => [200, {ticker: [{id: 't', text: 'Hello'}], welcome_bonus_coins: 1000}],
    'POST /v1/payments/quote': () => [200, {amount: 975, platform_fee: 0, fee_gst: 0, total: 975, coin_offer: {coins: 1000, discount: 10}, methods: [{id: 'upi', label: 'UPI'}, {id: 'wallet', label: 'KAMALO Wallet'}, {id: 'netbanking', label: 'Netbanking'}]}],
    'POST /v1/payments/intents': b => {intent = b; return [201, {intent_id: 'PI1'}];},
    'POST /v1/payments/confirm': () => {const o = order({method: intent.method}); orders.unshift(o); return [200, {status: 'SUCCESS', order: o, coins_credited: o.coins}];},
    'POST /v1/rewards/redeem': b => {const o = order({title: 'Voucher', amount: 0, coins: 0, coins_used: b.value * 100, method: 'Coins'}); orders.unshift(o); return [200, {voucher_id: 'V1', order: o}];},
    'POST /v1/kyc/pan/verify': () => {user.kyc = 'min'; return [200, {}];},
    'POST /v1/kyc/aadhaar/digilocker': () => [200, {url: 'https://digilocker.test/start', txn_id: 'DL1'}],
    'POST /v1/kyc/aadhaar/digilocker/verify': b => (b.txn_id === 'DL1' ? [200, {liveness_token: 'LT1'}] : [400, {}, 'Not verified']),
    'POST /v1/kyc/aadhaar/otp': () => [200, {txn_id: 'AT1'}],
    'POST /v1/kyc/aadhaar/verify': b => (b.txn_id === 'AT1' && b.otp === '123456' ? [200, {liveness_token: 'LT2'}] : [422, {field: 'otp'}, 'The code is incorrect']),
    'POST /v1/kyc/liveness': () => {user.kyc = 'full'; return [200, {liveness: true, face_match: 0.97, level: 'full'}];},
    'POST /v1/upi/mandates/intent': b => {mandates.unshift({id: 'UM2', purpose: b.purpose, amount: b.amount, on: true, status: 'ACTIVE', next_debit: iso(5), history: []}); return [201, {id: 'UM2'}];},
    'POST /v1/upi/mandates/UM2/approve': () => [200, mandates[0]],
    'GET /v1/wallet/prepaid': () => [200, {registered: false, kyc_status: '', card: null}],
    'POST /v1/wallet/prepaid/card': () => [201, {registered: true, kyc_status: 'MIN_KYC', card: {status: 'ACTIVE', last4: '0001'}}],
    'GET /v1/lending/application-form': () => [200, {enabled: true, loan_types: ['Personal loan', 'Home loan'], occupations: ['Service', 'Self-employed'], states: ['Goa', 'Gujarat', 'Kerala'],
      products: [{loan_type: 'Personal loan', min_amount: 10000, max_amount: 500000, tenures: [3, 6], rate: 11.5}, {loan_type: 'Home loan', min_amount: 200000, max_amount: 900000, tenures: [60, 120], rate: 9}],
      consent: 'I agree to share my application.', fee: 10, coins_back: 1000, note: 'Final terms come later.', profile: {name: 'Test User', phone: '9876543210', email: 'test@example.com', dob: '1990-01-15', age: 36, gender: 'Male'}, missing: [], genders: ['Male', 'Female', 'Other']}],
    'GET /v1/lending/loan-offers': () => [200, []],
    'GET /v1/lending/loan-lenders': () => [200, []],
    'GET /v1/lending/loan-applications': () => [200, []],
    'POST /v1/merchants': b => {shop = {name: b.name, category: b.category, city: b.city, upi: b.upi, views: 0, orders: 0, earnings: 0, offers: [{id: 'so1', title: b.offer.title, list_price: b.offer.price, discount_pct: b.offer.discount_pct}]}; return [201, shop];},
    'POST /v1/merchants/offers': b => {shop.offers.push({id: 'so2', title: b.title, list_price: b.price, discount_pct: 10}); return [201, {offer_id: 'so2', shop}];},
    'POST /v1/support/tickets': () => [201, {id: 'TKT1'}],
  };
  const fetch = async (url: string, init?: RequestInit) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    const method = init?.method ?? 'GET';
    const raw = init?.body as any;
    const body = raw instanceof FormData ? Object.fromEntries((raw as any).entries()) : raw ? JSON.parse(raw) : undefined;
    seen.push({method, path, body});
    const reveal = /^\/v1\/orders\/(\w+)(\/reveal)?$/.exec(path);
    const found = reveal && orders.find(o => o.id === reveal[1]);
    const [status, data, message]: Reply = found ? [200, reveal[2] ? {...found, revealed: true, code: 'AAAA-BBBB', pin: '1234'} : found] : answers[`${method} ${path}`]?.(body) ?? [404, {}, 'Not found'];
    return {ok: status < 300, status, json: async () => ({code: status, status: status < 300 ? 'T' : 'F', data, message: message ?? 'OK'})};
  };
  return {fetch, answers, seen, order, hunt};
};
