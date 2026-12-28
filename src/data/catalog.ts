/**
 * What the server's catalogue is kept in. Nothing here is sample data: content lists start empty and are filled by
 * features/home/catalog.ts. Only settings that a form cannot work without have a default, used when GET /v1/config fails.
 */
import {Booster, Merchant, Offer, Product} from '../types/models';
import {LoanProduct} from '../utils/rules';
import type {GradientName} from '../theme';

/** The city is sent with the hot-offers call. GET /v1/config can change it. */
export const APP_CONFIG = {city: 'greater-noida'};

/** Home and Fincado texts (GET /v1/home/content). */
export interface DealOfTheDay {offerId: string; title: string; text: string; cta: string}
export const HOME_CONTENT: {
  ticker: string[]; hunt: {reward: number; steps: string[]}; drive: {reward: number; steps: string[]}; deal: DealOfTheDay | null; welcomeBonus: number;
} = {ticker: [], hunt: {reward: 0, steps: []}, drive: {reward: 0, steps: []}, deal: null, welcomeBonus: 0};

/** Payment methods (GET /v1/payments/methods). The order is the display order. */
export type PayMethodId = 'upi' | 'wallet' | 'card' | 'netbanking';
export interface PayMethodInfo {id: PayMethodId; label: string; enabled: boolean; note?: string}
export const PAY_METHODS: PayMethodInfo[] = [];

/** Rupee limits shown on the KYC and Wallet screens (GET /v1/config, key "limits"). */
export const LIMITS = {walletMonthly: 10000, walletBalance: 200000};
/** Rupee limits of a single payment (same endpoint). */
export const PAY_LIMITS = {upiPerPayment: 100000, walletMinTopup: 10};

/** Shown until the server sends the user's own numbers (GET /v1/auto/community). */
export const COMMUNITY_EMPTY = {invited: 0, active: 0, coins: 0, month: {spending: 0, autoCoins: 0, communityCoins: 0, total: 0}};

export interface WelcomeOffer {offerId: string; denomination: number; save: number; coins: number}
/** Texts, links and form options (GET /v1/config). Contact details and links have no default: a wrong one is worse than none. */
export const APP_SETTINGS = {
  support: {email: '', hours: '', officer: 'Grievance officer'},
  links: {referralBase: '', shopBase: '', shareText: ''},
  quickAmounts: {scan: [100, 200, 500, 1000], wallet: [500, 1000, 2000, 5000]},
  businessCategories: ['Grocery', 'Food', 'Fashion', 'Electronics', 'Services', 'Beauty', 'Home'],
  autoLimits: {min: 200, max: 20000, startAfterDays: 5, validDays: 365},
  loanForm: {employment: ['Salaried', 'Self-employed', 'Business'], salaryDates: ['1', '5', '7', '10'], stages: ['Idea', 'Early revenue', 'Growing', 'Established']},
  chatSuggestions: [] as string[],
  welcomeOffer: null as WelcomeOffer | null,
};
export const INTERESTS = ['Fuel', 'Groceries', 'Shopping', 'Food', 'Movies', 'Travel', 'Bills', 'Fashion'];
/** The languages the app is translated into. */
export const LANGUAGES = [['en', 'English', 'English'], ['hi', 'हिन्दी', 'Hindi']];
export const TICKET_TOPICS = ['Payments and refunds', 'Coins and expiry', 'Auto KAMALO', 'KYC and account', 'Gift cards', 'Wallet and card'];

/** Name, category and letter of each brand, by offer id. Filled from the offers and the gift cards. */
export const BRANDS: Record<string, {n: string; c: string; i: string}> = {};
export const OFFERS: Offer[] = [];
export const BOOSTERS: Booster[] = [];
export const PRODUCTS: Product[] = [];
export const MERCHANTS: Merchant[] = [];
/** The first entry means "all". */
export const SHOP_CATEGORIES: string[] = [];
export const MART_CATEGORIES: string[] = [];
export const SYNONYMS: Record<string, string> = {};
export const VOUCHER_BRANDS: string[] = [];
export const VOUCHERS_BY_BRAND: Record<string, number[]> = {};
export const voucherValues = (brand: string): number[] => VOUCHERS_BY_BRAND[brand] ?? [];
export const AUTO_CATEGORIES: {g: string; items: [string, number][]}[] = [];
export const BILLERS: Record<string, string[]> = {};
export const PLANS: {price: number; text: string; popular?: boolean; coins?: number}[] = [];
export const BANKS: string[] = [];
export const LENDERS: string[] = [];
export const LOANS: LoanProduct[] = [];
export const FAQ: [string, string, string][] = [];

export interface HeroSlide {k: string; eb: string; h: string; p: string; cta: string; tag: string; g: GradientName; /** Button target: offer:<id>, booster:<id>, tab:<Shop|Auto|Fincado> or screen:<name>. */ a?: string}
export const HERO: HeroSlide[] = [];
