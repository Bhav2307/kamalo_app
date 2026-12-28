/** Fixed catalogue built into KAMALO 1.3.0. */
import {Booster, Merchant, Offer, Preset, Product} from '../types/models';
import {LoanProduct} from '../utils/rules';
import type {GradientName} from '../theme';

/** Settings the server can change. The city is sent with the hot-offers call. */
export const APP_CONFIG = {city: 'greater-noida'};

/** Home and Fincado texts that the server can change (GET /v1/home/content). These are the built-in defaults. */
export interface DealOfTheDay {offerId: string; title: string; text: string; cta: string}
export const HOME_CONTENT: {
  ticker: string[]; hunt: {reward: number; steps: string[]}; drive: {reward: number; steps: string[]}; deal: DealOfTheDay | null; welcomeBonus: number;
} = {
  ticker: ['3X Coins on Blinkit groceries', 'Fuel 2X on HP Pay', 'PVR INOX ₹50 off', '+5,000 Coins on weekend stays', 'Electricity bill: 1,250 Coins', 'Swiggy ₹40 off'],
  hunt: {reward: 1000, steps: ['Sign in', 'Make 1 transaction', 'Invite a friend', 'Set up Auto KAMALO']},
  drive: {reward: 2000, steps: ['Open KAMALO', 'Make 1 transaction', 'Invite 1 person', 'Share a deal']},
  deal: {offerId: 'hp', title: 'Deal of the Day', text: 'HP Pay · save ₹20 and earn 2,000 Coins', cta: 'DO IT NOW'},
  welcomeBonus: 1000,
};

/** Payment methods (GET /v1/payments/methods). The order is the display order. */
export type PayMethodId = 'upi' | 'wallet' | 'card' | 'netbanking';
export interface PayMethodInfo {id: PayMethodId; label: string; enabled: boolean; note?: string}
export const PAY_METHODS: PayMethodInfo[] = [
  {id: 'upi', label: 'UPI', enabled: true}, {id: 'wallet', label: 'KAMALO Wallet', enabled: true},
  {id: 'card', label: 'Card', enabled: true}, {id: 'netbanking', label: 'Netbanking', enabled: true},
];

/** Rupee limits shown on the KYC and Wallet screens (GET /v1/config, key "limits"). */
export const LIMITS = {walletMonthly: 10000, walletBalance: 200000};
/** Rupee limits of a single payment (same endpoint). */
export const PAY_LIMITS = {upiPerPayment: 100000, walletMinTopup: 10};

/** Shown on the Auto screen until the server sends the user's own numbers (GET /v1/auto/community). A new user has nothing yet, so these are zeros. */
export const COMMUNITY_EMPTY = {invited: 0, active: 0, coins: 0, month: {spending: 0, autoCoins: 0, communityCoins: 0, total: 0}};

/** Texts, links and small lists the server can change (GET /v1/config). These are the built-in defaults. */
export const APP_SETTINGS = {
  support: {email: 'grievance@kamalo.example', hours: 'Mon to Sat, 9 AM to 6 PM', officer: 'Grievance officer'},
  links: {referralBase: 'kamalo.app/j', shopBase: 'kamalo.example/shop', shareText: ''},
  quickAmounts: {scan: [100, 200, 500, 1000], wallet: [500, 1000, 2000, 5000]},
  businessCategories: ['Grocery', 'Food', 'Fashion', 'Electronics', 'Services', 'Beauty', 'Home'],
  autoLimits: {min: 200, max: 20000, startAfterDays: 5, validDays: 365},
  loanForm: {employment: ['Salaried', 'Self-employed', 'Business'], salaryDates: ['1', '5', '7', '10'], stages: ['Idea', 'Early revenue', 'Growing', 'Established']},
  chatSuggestions: ['Where is my refund?', 'Coins not credited', 'Cancel Auto KAMALO', 'Talk to an agent'],
  welcomeOffer: {offerId: 'amz', denomination: 1000, save: 10, coins: 1000},
};

export const BRANDS: Record<string, {n: string; c: string; i: string}> = {
  hp: {n: 'HP Pay', c: 'Fuel', i: 'HP'}, amz: {n: 'Amazon', c: 'Shopping', i: 'a'}, blk: {n: 'Blinkit', c: 'Grocery', i: 'b'},
  flp: {n: 'Flipkart', c: 'Shopping', i: 'F'}, pvr: {n: 'PVR INOX', c: 'Movies', i: 'P'}, swg: {n: 'Swiggy', c: 'Food', i: 'S'},
  ubr: {n: 'Uber', c: 'Travel', i: 'U'}, ele: {n: 'Electricity', c: 'Bills', i: 'E'}, jio: {n: 'Jio Recharge', c: 'Bills', i: 'J'},
  myn: {n: 'Myntra', c: 'Fashion', i: 'M'}, cro: {n: 'Croma', c: 'Electronics', i: 'C'}, htl: {n: 'Hotel Stays', c: 'Travel', i: 'H'},
  zom: {n: 'Zomato', c: 'Food', i: 'Z'}, bb: {n: 'BigBasket', c: 'Grocery', i: 'B'}, nyk: {n: 'Nykaa', c: 'Beauty', i: 'N'},
};
export const OFFERS: Offer[] = [
  {id: 'hp', spend: 2000, save: 20, coins: 2000, cta: 'USE NOW'},
  {id: 'amz', spend: 1000, save: 25, coins: 1500, cta: 'SHOP NOW', gc: true},
  {id: 'blk', spend: 1000, save: 30, coins: 1500, cta: 'SHOP NOW', gc: true},
  {id: 'flp', spend: 2000, save: 50, coins: 2500, cta: 'SHOP NOW', gc: true, partner: true},
  {id: 'pvr', spend: 500, save: 50, coins: 800, cta: 'BOOK NOW', gc: true},
  {id: 'swg', spend: 500, save: 40, coins: 700, cta: 'ORDER NOW', gc: true},
  {id: 'ubr', spend: 500, save: 20, coins: 600, cta: 'USE NOW', gc: true},
  {id: 'myn', spend: 1500, save: 90, coins: 1800, cta: 'SHOP NOW', gc: true},
  {id: 'cro', spend: 5000, save: 150, coins: 4000, cta: 'SHOP NOW', gc: true},
  {id: 'htl', spend: 3000, save: 240, coins: 3500, cta: 'BOOK NOW', partner: true},
  {id: 'ele', spend: 2500, save: 0, coins: 1250, cta: 'PAY BILL'},
  {id: 'jio', spend: 299, save: 0, coins: 300, cta: 'RECHARGE'},
];
export const BOOSTERS: Booster[] = [
  {id: 'blk', mult: '3X', title: 'Grocery Booster', spend: 2000, coins: 3000, save: 60, cta: 'BOOST MY COINS', ends: 2},
  {id: 'htl', mult: '+5,000', title: 'Weekend Travel Booster', spend: 5000, coins: 5000, save: 300, cta: 'GET OFFER', ends: 3},
  {id: 'hp', mult: '2X', title: 'Fuel Booster', spend: 2000, coins: 4000, save: 20, cta: 'BOOST MY COINS', ends: 1},
];
export const PRODUCTS: Product[] = [
  ['Wireless Earbuds Pro', 1499, 1699, 500, 'Electronics'], ['Basmati Rice 5 kg', 649, 749, 250, 'Grocery'], ['Cotton Kurta', 899, 1199, 350, 'Fashion'],
  ['Steel Bottle 1 L', 399, 499, 150, 'Home'], ['Smartphone Stand', 349, 449, 120, 'Electronics'], ['Festive Gift Box', 999, 1299, 400, 'Lifestyle'],
  ['Smart Watch Lite', 2199, 2999, 700, 'Electronics'], ['Masoor Dal 2 kg', 259, 299, 90, 'Grocery'], ['Denim Jacket', 1599, 2399, 550, 'Fashion'],
  ['Scented Candles', 449, 699, 160, 'Lifestyle'], ['Non-stick Pan', 799, 1199, 280, 'Home'], ['Bedsheet Set', 699, 999, 240, 'Home'],
].map(([n, p, m, c, cat]) => ({n, p, m, c, cat}) as Product);
export const MERCHANTS: Merchant[] = [
  {n: 'Sharma Kirana Store', c: 'Grocery', d: '0.4 km', save: 15, coins: 400},
  {n: 'City Medicos', c: 'Pharmacy', d: '0.9 km', save: 25, coins: 500},
  {n: 'Brew & Bake Cafe', c: 'Food', d: '1.2 km', save: 30, coins: 350},
  {n: 'Galaxy Mobiles', c: 'Electronics', d: '2.1 km', save: 200, coins: 1500},
];
export const SHOP_CATEGORIES = ['Hot', 'Fuel', 'Grocery', 'Travel', 'Food', 'Movies', 'Fashion', 'Electronics', 'Bills', 'Shopping'];
export const MART_CATEGORIES = ['Electronics', 'Grocery', 'Fashion', 'Home', 'Lifestyle', 'Deals', 'Local'];
export const SYNONYMS: Record<string, string> = {petrol: 'fuel', diesel: 'fuel', kirana: 'grocery', ration: 'grocery', bijli: 'bills', recharge: 'bills', cinema: 'movies', khana: 'food', flight: 'travel', hotel: 'travel', clothes: 'fashion'};
export const VOUCHER_BRANDS = ['amz', 'flp', 'swg', 'myn', 'pvr', 'zom', 'bb', 'nyk'];
export const VOUCHER_VALUES = [100, 250, 500, 1000];
/** Values the server lists for one brand. A brand that is not here uses VOUCHER_VALUES. */
export const VOUCHERS_BY_BRAND: Record<string, number[]> = {};
export const voucherValues = (brand: string): number[] => VOUCHERS_BY_BRAND[brand] ?? VOUCHER_VALUES;
export const INTERESTS = ['Fuel', 'Groceries', 'Shopping', 'Food', 'Movies', 'Travel', 'Bills', 'Fashion'];
export const LANGUAGES = [['en', 'English', 'English'], ['hi', 'हिन्दी', 'Hindi'], ['bn', 'বাংলা', 'Bengali · coming soon'], ['ta', 'தமிழ்', 'Tamil · coming soon'], ['te', 'తెలుగు', 'Telugu · coming soon'], ['mr', 'मराठी', 'Marathi · coming soon']];
export const AUTO_CATEGORIES: {g: string; items: [string, number][]}[] = [
  {g: 'Bills', items: [['Electricity', 2500], ['Mobile', 299], ['Broadband', 799], ['DTH', 450], ['Insurance', 1800], ['Other recurring bills', 1000]]},
  {g: 'Lifestyle', items: [['OTT', 499], ['Subscriptions', 299], ['Memberships', 999]]},
  {g: 'Travel / Fuel', items: [['Fuel', 5000], ['Travel', 2000], ['Transport', 1500]]},
  {g: 'Other recurring expenses', items: [['Rent', 15000], ['School fees', 4000]]},
];
export const BILLERS: Record<string, string[]> = {
  Electricity: ['UPPCL (Urban)', 'BSES Rajdhani', 'Tata Power Delhi', 'MSEDCL Maharashtra'], Mobile: ['Jio', 'Airtel', 'Vi', 'BSNL'],
  Broadband: ['Airtel Xstream', 'JioFiber', 'ACT Fibernet'], DTH: ['Tata Play', 'Airtel Digital TV', 'Dish TV'],
  Gas: ['Indraprastha Gas', 'Mahanagar Gas', 'Indane LPG'], Water: ['Delhi Jal Board', 'Noida Authority'],
  FASTag: ['NHAI FASTag', 'Paytm FASTag', 'ICICI FASTag'], Insurance: ['LIC', 'HDFC Life', 'Star Health'],
};
export const PLANS: {price: number; text: string; popular?: boolean; coins?: number}[] = [
  {price: 199, text: '28 days · 1.5 GB/day · Unlimited calls'}, {price: 299, text: '28 days · 2 GB/day · Unlimited calls', popular: true},
  {price: 479, text: '56 days · 1.5 GB/day · Unlimited calls'}, {price: 719, text: '84 days · 2 GB/day · Unlimited calls'},
  {price: 2999, text: '365 days · 2.5 GB/day · Unlimited calls'},
];
export const BANKS = ['SBI', 'HDFC', 'ICICI', 'Axis', 'Kotak'];
export const PEOPLE = [['Priya Sharma', '98••••4210'], ['Rahul Verma', '99••••1187'], ['Sharma Kirana', '97••••5530'], ['Anita Singh', '96••••7702']];
export const LENDERS = ['Sample Lender A (NBFC)', 'Sample Lender B (Bank)'];
export const LOANS: LoanProduct[] = [
  {key: 'salary', name: 'Salary Advance', hint: 'Up to 50% of salary', min: 2000, max: 50000, rate: [0, 0], fee: [149, 199], tenures: [1], flat: true, kyc: 'min'},
  {key: 'personal', name: 'Personal Loan', hint: '₹10,000 to ₹5 lakh', min: 10000, max: 500000, rate: [13.5, 16], fee: [1.5, 2], tenures: [6, 12, 24, 36], kyc: 'full'},
  {key: 'business', name: 'Business Loan', hint: 'For shops and MSMEs', min: 50000, max: 1000000, rate: [15, 18], fee: [2, 2.5], tenures: [12, 24, 36], kyc: 'full'},
  {key: 'credit', name: 'Credit Line', hint: 'Use as needed, pay as used', min: 5000, max: 100000, rate: [18, 21], fee: [0, 1], tenures: [3, 6, 12], kyc: 'full'},
  {key: 'gold', name: 'Gold Loan', hint: 'Against your gold', min: 10000, max: 300000, rate: [9.5, 11], fee: [0.5, 1], tenures: [6, 12], kyc: 'full'},
];
export const FAQ: [string, string, string][] = [
  ['Payments and refunds', 'My payment failed but money was debited', 'It is refunded automatically to the same account in 3 to 5 working days. Track it under My Orders > Refunds.'],
  ['Payments and refunds', 'How long does a refund take?', 'UPI refunds usually arrive in 1 to 3 working days, cards and netbanking in 5 to 7.'],
  ['Coins and expiry', 'When do my Coins expire?', '90 days after you earn them. Oldest Coins are used first.'],
  ['Coins and expiry', 'I did not get Coins for a purchase', 'Coins for partner offers credit after the partner confirms, usually within 48 hours.'],
  ['Auto KAMALO', 'How do I cancel an Auto KAMALO mandate?', 'Open Auto KAMALO, tap the mandate and choose Cancel. It stops future debits right away.'],
  ['Auto KAMALO', 'Will I be told before a debit?', 'Yes. You get an alert 24 hours before every auto-debit.'],
  ['KYC and account', 'Why do you need my PAN?', 'PAN is required by RBI rules to activate a prepaid wallet.'],
  ['Gift cards', 'Where is my gift card code?', 'In My Orders. Open the order and scratch the card to reveal the code.'],
  ['Wallet and card', 'How do I freeze my card?', 'Open Prepaid Card and switch on Freeze card. You can unfreeze anytime.'],
];
export const TICKET_TOPICS = ['Payments and refunds', 'Coins and expiry', 'Auto KAMALO', 'KYC and account', 'Gift cards', 'Wallet and card'];
export const PRESETS: Record<Preset, {coins: number; goldEarn: number; community: number; streak: number; recent: string[]; label: string}> = {
  active: {coins: 24500, goldEarn: 0, community: 0, streak: 5, recent: ['hp', 'amz', 'blk', 'flp', 'pvr'], label: 'Active user'},
  new: {coins: 1000, goldEarn: 0, community: 0, streak: 0, recent: [], label: 'New user'},
  near: {coins: 26800, goldEarn: 0, community: 0, streak: 6, recent: ['hp', 'blk', 'amz'], label: 'Near Silver'},
  silver: {coins: 42500, goldEarn: 9500, community: 63, streak: 7, recent: ['hp', 'amz', 'blk', 'swg', 'ele'], label: 'Silver user'},
  expiring: {coins: 18200, goldEarn: 0, community: 0, streak: 2, recent: ['amz', 'swg', 'hp'], label: 'Coins expiring'},
};
export interface HeroSlide {k: string; eb: string; h: string; p: string; cta: string; tag: string; g: GradientName; /** Server-set button target: offer:<id>, booster:<id>, tab:<Shop|Auto|Fincado> or screen:<name>. Empty = the app's own. */ a?: string}
export const HERO: HeroSlide[] = [
  {k: 'fuel', eb: "Today's KAMALO deal", h: 'Fuel karo. Coins kamalo.', p: 'Pay via HP Pay. Save ₹20 + earn 2,000 Coins.', cta: 'GET THIS OFFER', tag: 'ENDS TONIGHT', g: 'sunset'},
  {k: 'diwali', eb: 'Diwali Dhamaka', h: 'Up to 5X Coins this festive season', p: 'Gift cards, fashion and electronics.', cta: 'SHOP THE SALE', tag: 'FESTIVE', g: 'festive'},
  {k: 'grocery', eb: 'Grocery Booster', h: '3X Coins on groceries', p: 'Blinkit · spend ₹2,000, earn 3,000 Coins.', cta: 'BOOST MY COINS', tag: 'BOOSTER', g: 'emerald'},
  {k: 'travel', eb: 'Weekend getaway', h: '+5,000 Coins on hotel stays', p: 'Any stay above ₹5,000 this weekend.', cta: 'GET OFFER', tag: 'SPONSORED', g: 'sky'},
  {k: 'bills', eb: 'Bharat BillPay', h: 'Pay bills. Earn every month.', p: 'Electricity, mobile, DTH and more.', cta: 'PAY A BILL', tag: 'NEW', g: 'teal'},
  {k: 'silver', eb: 'Your goal', h: 'Your Silver Coin awaits', p: 'See the fastest way to unlock it.', cta: 'SEE MY JOURNEY', tag: '', g: 'night'},
];
