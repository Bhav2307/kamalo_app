/**
 * Puts the server's catalogue into the lists the screens already read (data/catalog.ts).
 * A list the server sent empty, or did not send, is left as it is, so the app always has something to show.
 */
import {APP_SETTINGS, APP_CONFIG, HeroSlide, PAY_LIMITS, VOUCHERS_BY_BRAND, AUTO_CATEGORIES, HOME_CONTENT, LIMITS, PAY_METHODS, PayMethodId, BANKS, BILLERS, BOOSTERS, BRANDS, FAQ, HERO, INTERESTS, LANGUAGES, LENDERS, LOANS, MART_CATEGORIES, MERCHANTS, OFFERS, PLANS, PRODUCTS, SHOP_CATEGORIES, SYNONYMS, TICKET_TOPICS, VOUCHER_BRANDS} from '../../data/catalog';
import {env} from '../../services/env';
import {gradients} from '../../theme';
import type {GradientName} from '../../theme';
import {applyRules, LoanProduct, RULES, RulesPayload} from '../../utils/rules';

export interface ServerOffer {id: string; brand: string; category: string; spend: number; save: number; coins: number; giftcard: boolean; sponsored: boolean; letter: string; cta: string; valid_till?: string | null}
interface ServerBooster {id: string; title: string; multiplier: string; spend: number; save: number; coins: number; ends_in_days: number; cta: string; offer: ServerOffer}
interface ServerBanner {id: string; kicker?: string; title: string; text?: string; tag?: string; cta?: string; color?: string; action?: string}
interface ServerGiftCard {id: string; offer_id: string; denominations: number[]}
interface ServerProduct {name: string; category: string; price: number; old_price: number; coins: number; delivery_text?: string}
interface ServerMerchant {name: string; category: string; distance_km: number; save: number; coins: number; min_spend?: number}
interface ServerBiller {name: string; category: string}
interface ServerPlan {price: number; days: number; data: string; popular: boolean; coins?: number; benefits?: string}
interface ServerAutoItem {name: string; group: string; amount: number}
interface ServerFaq {topic: string; question: string; answer: string}

export interface CatalogPayload {
  banners?: ServerBanner[]; offers?: ServerOffer[]; boosters?: ServerBooster[]; giftcards?: ServerGiftCard[]; products?: ServerProduct[];
  merchants?: ServerMerchant[]; billers?: {categories: string[]; billers: ServerBiller[]}; plans?: ServerPlan[]; autoItems?: ServerAutoItem[];
  faqs?: {topics: string[]; items: ServerFaq[]};
  /** GET /v1/config: business rules and the lists that do not belong to one feature. */
  config?: {
    rules?: RulesPayload; city?: string; interests?: string[]; banks?: string[]; lenders?: string[];
    languages?: {code: string; name: string; sub?: string}[]; loans?: LoanProduct[];
    limits?: {min_kyc?: {wallet_monthly?: number}; full_kyc?: {wallet_balance?: number}; upi_per_payment?: number; wallet_min_topup?: number};
    auto_limits?: {min?: number; max?: number; start_after_days?: number; valid_days?: number; max_debit_multiplier?: number};
    loan_form?: {employment_types?: string[]; salary_dates?: (number | string)[]; funding_stages?: string[]}; chat_suggestions?: string[];
    quick_amounts?: {scan?: number[]; wallet?: number[]}; business_categories?: string[];
    support?: {grievance_email?: string; grievance_hours?: string; grievance_officer?: string};
    links?: {referral_base_url?: string; shop_base_url?: string; share_text?: string};
    welcome_offer?: {offer_id?: string; denomination?: number; save?: number; coins?: number};
  };
  /** GET /v1/home/content */
  content?: HomeContentPayload;
  /** GET /v1/catalog/categories */
  categories?: {shop?: string[]; mart?: string[]; synonyms?: Record<string, string>};
}

interface ServerStep {id: string; title: string}
export interface HomeContentPayload {
  ticker?: {id: string; text: string}[]; hunt?: {reward_coins?: number; steps?: ServerStep[]}; drive?: {reward_coins?: number; steps?: ServerStep[]};
  deal_of_the_day?: {offer_id: string; title: string; text: string; cta: string} | null; welcome_bonus_coins?: number;
}
export interface ServerPayMethod {id: string; label?: string; enabled?: boolean; note?: string}

const positive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
const isLoan = (l: LoanProduct): boolean =>
  !!l && !!l.key && !!l.name && l.max > l.min && l.rate?.length > 0 && l.fee?.length === l.rate.length && Array.isArray(l.tenures) && l.tenures.length > 0 && (l.kyc === 'min' || l.kyc === 'full');
/** For settings the app cannot work without: an empty answer keeps what is there. */
const swap = <T>(list: T[], next: T[] | undefined) => {if (next?.length) {list.splice(0, list.length, ...next);}};
/** For content: with a server, an empty answer means there is nothing to show. The demo keeps its own content. */
const replace = <T>(list: T[], next: T[] | undefined) => {if (next && (next.length || !env.useMock)) {list.splice(0, list.length, ...next);}};
const clearMap = (map: Record<string, unknown>) => Object.keys(map).forEach(k => {delete map[k];});

/**
 * Empties the built-in content before the first server call, so that demo offers, shops, plans or lenders are never shown to a real user.
 * BRANDS stays: it only turns a brand id into a name. Settings such as languages stay, because onboarding needs them.
 */
export const clearDemoCatalog = (): void => {
  [HERO, OFFERS, BOOSTERS, PRODUCTS, MERCHANTS, VOUCHER_BRANDS, PLANS, AUTO_CATEGORIES, FAQ, BANKS, LENDERS, LOANS, HOME_CONTENT.ticker, HOME_CONTENT.hunt.steps, HOME_CONTENT.drive.steps]
    .forEach(list => {list.length = 0;});
  clearMap(BILLERS);
  HOME_CONTENT.deal = null;
};

/** The ticker takes 1 to 10 lines. The hunt and the drive need exactly 4 steps, because the server tracks 4 flags for each. */
const applyHomeContent = (h: HomeContentPayload | undefined): void => {
  if (!h) {return;}
  swap(HOME_CONTENT.ticker, h.ticker?.filter(t => !!t.text).slice(0, 10).map(t => t.text));
  (['hunt', 'drive'] as const).forEach(k => {
    const src = h[k];
    if (src?.steps?.length === 4 && src.steps.every(x => !!x.title)) {HOME_CONTENT[k].steps.splice(0, 4, ...src.steps.map(x => x.title));}
    if (positive(src?.reward_coins)) {HOME_CONTENT[k].reward = src.reward_coins;}
  });
  const d = h.deal_of_the_day;
  if (d === null) {HOME_CONTENT.deal = null;} else if (d && d.offer_id in BRANDS && d.title) {HOME_CONTENT.deal = {offerId: d.offer_id, title: d.title, text: d.text ?? '', cta: d.cta || 'DO IT NOW'};}
  if (positive(h.welcome_bonus_coins)) {HOME_CONTENT.welcomeBonus = h.welcome_bonus_coins;}
};

const METHOD_IDS: PayMethodId[] = ['upi', 'wallet', 'card', 'netbanking'];
/** Takes the server's methods, in its order. Unknown ids are dropped, because the payment calls only know these four. */
export const applyPayMethods = (items: ServerPayMethod[] | undefined): void => {
  const known = (items ?? []).filter(m => METHOD_IDS.includes(m.id as PayMethodId));
  const next = known.map(m => ({
    id: m.id as PayMethodId, label: m.label?.trim() || (PAY_METHODS.find(x => x.id === m.id)?.label ?? m.id), enabled: m.enabled !== false,
    ...(m.note ? {note: m.note.slice(0, 60)} : {}),
  }));
  swap(PAY_METHODS, next);
};

type Config = NonNullable<CatalogPayload['config']>;
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
/** Only values that are present and well formed replace the defaults. */
const applySettings = (cfg: Config): void => {
  const s = APP_SETTINGS;
  if (text(cfg.support?.grievance_email)) {s.support.email = cfg.support.grievance_email.trim();}
  if (text(cfg.support?.grievance_hours)) {s.support.hours = cfg.support.grievance_hours.trim();}
  if (text(cfg.support?.grievance_officer)) {s.support.officer = cfg.support.grievance_officer.trim();}
  if (text(cfg.links?.referral_base_url)) {s.links.referralBase = cfg.links.referral_base_url.trim().replace(/\/+$/, '');}
  if (text(cfg.links?.shop_base_url)) {s.links.shopBase = cfg.links.shop_base_url.trim().replace(/\/+$/, '');}
  if (typeof cfg.links?.share_text === 'string') {s.links.shareText = cfg.links.share_text;}
  const amounts = cfg.quick_amounts?.scan?.filter(positive);
  if (amounts?.length) {s.quickAmounts.scan.splice(0, s.quickAmounts.scan.length, ...amounts.slice(0, 6));}
  const wallet = cfg.quick_amounts?.wallet?.filter(positive);
  if (wallet?.length) {s.quickAmounts.wallet.splice(0, s.quickAmounts.wallet.length, ...wallet.slice(0, 6));}
  const auto = cfg.auto_limits;
  if (positive(auto?.min)) {s.autoLimits.min = auto.min;}
  if (positive(auto?.max)) {s.autoLimits.max = auto.max;}
  if (positive(auto?.start_after_days)) {s.autoLimits.startAfterDays = auto.start_after_days;}
  if (positive(auto?.valid_days)) {s.autoLimits.validDays = auto.valid_days;}
  if (positive(auto?.max_debit_multiplier)) {RULES.mandateMaxMult = auto.max_debit_multiplier;}
  if (positive(cfg.limits?.upi_per_payment)) {PAY_LIMITS.upiPerPayment = cfg.limits.upi_per_payment;}
  if (positive(cfg.limits?.wallet_min_topup)) {PAY_LIMITS.walletMinTopup = cfg.limits.wallet_min_topup;}
  swap(s.loanForm.employment, cfg.loan_form?.employment_types?.filter(text));
  swap(s.loanForm.salaryDates, cfg.loan_form?.salary_dates?.map(String));
  swap(s.loanForm.stages, cfg.loan_form?.funding_stages?.filter(text));
  swap(s.chatSuggestions, cfg.chat_suggestions?.filter(text));
  swap(s.businessCategories, cfg.business_categories?.filter(text));
  const w = cfg.welcome_offer;
  if (w?.offer_id && w.offer_id in BRANDS && positive(w.denomination)) {
    s.welcomeOffer = {offerId: w.offer_id, denomination: w.denomination, save: Math.max(0, w.save ?? 0), coins: Math.max(0, w.coins ?? 0)};
  }
};

export const applyCatalog = (c: CatalogPayload): void => {
  const offers = (c.offers ?? []).filter(o => o.brand && o.category);
  offers.forEach(o => {BRANDS[o.id] = {n: o.brand, c: o.category, i: o.letter};});
  replace(OFFERS, c.offers && offers.map(o => ({id: o.id, spend: o.spend, save: o.save, coins: o.coins, cta: o.cta, ...(o.giftcard ? {gc: true} : {}), ...(o.sponsored ? {partner: true} : {}), ...(o.valid_till ? {validTill: o.valid_till} : {})})));
  // The app names a booster by the offer it sells (blk), the server by its theme (grocery).
  replace(BOOSTERS, c.boosters?.filter(b => b.offer && b.offer.id in BRANDS).map(b => ({id: b.offer.id, sid: b.id, mult: b.multiplier, title: b.title, spend: b.spend, coins: b.coins, save: b.save, cta: b.cta, ends: b.ends_in_days})));
  replace(PRODUCTS, c.products?.map(p => ({n: p.name, p: p.price, m: p.old_price, c: p.coins, cat: p.category, ...(p.delivery_text ? {delivery: p.delivery_text} : {})})));
  replace(MERCHANTS, c.merchants?.map(m => ({n: m.name, c: m.category, d: `${m.distance_km} km`, save: m.save, coins: m.coins, ...(positive(m.min_spend) ? {minSpend: m.min_spend} : {})})));
  const cards = (c.giftcards ?? []).filter(g => g.offer_id in BRANDS);
  replace(VOUCHER_BRANDS, c.giftcards && cards.map(g => g.offer_id));
  cards.forEach(g => {if (g.denominations?.length) {VOUCHERS_BY_BRAND[g.offer_id] = g.denominations;}});
  if (c.billers?.billers.length) {
    Object.keys(BILLERS).forEach(k => {delete BILLERS[k];});
    c.billers.categories.forEach(cat => {BILLERS[cat] = c.billers!.billers.filter(b => b.category === cat).map(b => b.name);});
  }
  replace(PLANS, c.plans?.map(p => ({price: p.price, text: [`${p.days} days`, p.data, p.benefits].filter(Boolean).join(' · '), ...(p.popular ? {popular: true} : {}), ...(positive(p.coins) ? {coins: p.coins} : {})})));
  if (c.autoItems?.length) {
    const groups: {g: string; items: [string, number][]}[] = [];
    c.autoItems.forEach(i => {
      const g = groups.find(x => x.g === i.group) ?? (groups[groups.push({g: i.group, items: []}) - 1]);
      g.items.push([i.name, i.amount]);
    });
    swap(AUTO_CATEGORIES, groups);
  }
  if (c.faqs?.items.length) {
    swap(FAQ, c.faqs.items.map(f => [f.topic, f.question, f.answer] as [string, string, string]));
    swap(TICKET_TOPICS, c.faqs.topics);
  }
  const cfg = c.config;
  if (cfg) {
    applyRules(cfg.rules);
    if (cfg.city?.trim()) {APP_CONFIG.city = cfg.city.trim();}
    swap(INTERESTS, cfg.interests);
    swap(BANKS, cfg.banks);
    swap(LENDERS, cfg.lenders);
    swap(LANGUAGES, cfg.languages?.map(l => [l.code, l.name, l.sub ?? l.name] as string[]));
    swap(LOANS, cfg.loans?.filter(isLoan));
    applySettings(cfg);
    if (positive(cfg.limits?.min_kyc?.wallet_monthly)) {LIMITS.walletMonthly = cfg.limits.min_kyc.wallet_monthly;}
    if (positive(cfg.limits?.full_kyc?.wallet_balance)) {LIMITS.walletBalance = cfg.limits.full_kyc.wallet_balance;}
  }
  applyHomeContent(c.content);
  if (c.categories) {
    swap(SHOP_CATEGORIES, c.categories.shop);
    swap(MART_CATEGORIES, c.categories.mart);
    if (c.categories.synonyms && Object.keys(c.categories.synonyms).length) {
      Object.keys(SYNONYMS).forEach(k => {delete SYNONYMS[k];});
      Object.assign(SYNONYMS, c.categories.synonyms);
    }
  }
  // The server's slides replace the built-in ones: any number, in its order. The built-in mock sends no text, so the demo keeps its own.
  const colours = Object.keys(gradients) as GradientName[];
  const slides = c.banners?.filter(b => b.title && b.kicker).map((b, i): HeroSlide => {
    const own = HERO.find(x => x.k === b.id);
    const colour = b.color && b.color in gradients ? (b.color as GradientName) : own?.g ?? colours[i % colours.length];
    const action = b.action ?? own?.a;
    return {k: b.id, eb: b.kicker ?? '', h: b.title.replace(/\s*\n\s*/g, ' '), p: b.text ?? '', cta: b.cta ?? 'SEE MORE', tag: b.tag ?? '', g: colour, ...(action ? {a: action} : {})};
  });
  replace(HERO, slides);
};
