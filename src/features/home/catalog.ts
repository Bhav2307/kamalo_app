/**
 * Puts the server's catalogue into the lists the screens already read (data/catalog.ts).
 * A list the server sent empty, or did not send, is left as it is, so the app always has something to show.
 */
import {APP_CONFIG, AUTO_CATEGORIES, HOME_CONTENT, LIMITS, PAY_METHODS, PayMethodId, BANKS, BILLERS, BOOSTERS, BRANDS, FAQ, HERO, INTERESTS, LANGUAGES, LENDERS, LOANS, MART_CATEGORIES, MERCHANTS, OFFERS, PLANS, PRODUCTS, SHOP_CATEGORIES, SYNONYMS, TICKET_TOPICS, VOUCHER_BRANDS, VOUCHER_VALUES} from '../../data/catalog';
import {gradients} from '../../theme';
import {applyRules, LoanProduct, RulesPayload} from '../../utils/rules';

export interface ServerOffer {id: string; brand: string; category: string; spend: number; save: number; coins: number; giftcard: boolean; sponsored: boolean; letter: string; cta: string}
interface ServerBooster {id: string; title: string; multiplier: string; spend: number; save: number; coins: number; ends_in_days: number; cta: string; offer: ServerOffer}
interface ServerBanner {id: string; kicker?: string; title: string; text?: string; tag?: string; cta?: string; color?: string; action?: string}
interface ServerGiftCard {id: string; offer_id: string; denominations: number[]}
interface ServerProduct {name: string; category: string; price: number; old_price: number; coins: number}
interface ServerMerchant {name: string; category: string; distance_km: number; save: number; coins: number}
interface ServerBiller {name: string; category: string}
interface ServerPlan {price: number; days: number; data: string; popular: boolean}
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
    limits?: {min_kyc?: {wallet_monthly?: number}; full_kyc?: {wallet_balance?: number}};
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
  !!l && !!l.key && !!l.name && l.max > l.min && l.rate?.length === 2 && l.fee?.length === 2 && Array.isArray(l.tenures) && l.tenures.length > 0 && (l.kyc === 'min' || l.kyc === 'full');
const swap = <T>(list: T[], next: T[] | undefined) => {if (next?.length) {list.splice(0, list.length, ...next);}};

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

export const applyCatalog = (c: CatalogPayload): void => {
  const offers = (c.offers ?? []).filter(o => o.brand && o.category);
  offers.forEach(o => {BRANDS[o.id] = {n: o.brand, c: o.category, i: o.letter};});
  swap(OFFERS, offers.map(o => ({id: o.id, spend: o.spend, save: o.save, coins: o.coins, cta: o.cta, ...(o.giftcard ? {gc: true} : {}), ...(o.sponsored ? {partner: true} : {})})));
  // The app names a booster by the offer it sells (blk), the server by its theme (grocery).
  swap(BOOSTERS, c.boosters?.filter(b => b.offer).map(b => ({id: b.offer.id, mult: b.multiplier, title: b.title, spend: b.spend, coins: b.coins, save: b.save, cta: b.cta, ends: b.ends_in_days})));
  swap(PRODUCTS, c.products?.map(p => ({n: p.name, p: p.price, m: p.old_price, c: p.coins, cat: p.category})));
  swap(MERCHANTS, c.merchants?.map(m => ({n: m.name, c: m.category, d: `${m.distance_km} km`, save: m.save, coins: m.coins})));
  const cards = (c.giftcards ?? []).filter(g => g.offer_id in BRANDS);
  swap(VOUCHER_BRANDS, cards.map(g => g.offer_id));
  swap(VOUCHER_VALUES, cards[0]?.denominations);
  if (c.billers?.billers.length) {
    Object.keys(BILLERS).forEach(k => {delete BILLERS[k];});
    c.billers.categories.forEach(cat => {BILLERS[cat] = c.billers!.billers.filter(b => b.category === cat).map(b => b.name);});
  }
  swap(PLANS, c.plans?.map(p => ({price: p.price, text: `${p.days} days · ${p.data} · Unlimited calls`, ...(p.popular ? {popular: true} : {})})));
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
    swap(LENDERS, cfg.lenders?.length === 2 ? cfg.lenders : undefined); // the loan screens compare exactly two lenders
    swap(LANGUAGES, cfg.languages?.map(l => [l.code, l.name, l.sub ?? l.name] as string[]));
    swap(LOANS, cfg.loans?.filter(isLoan));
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
  // Only the words of a slide change, plus its colour and button target when the server names a known one. Its colour and its button action stay with the app.
  (c.banners ?? []).forEach(b => {
    const h = HERO.find(x => x.k === b.id);
    if (!h || !b.kicker) {return;}
    if (b.color && b.color in gradients) {h.g = b.color as typeof h.g;}
    if (b.action) {h.a = b.action;}
    h.eb = b.kicker ?? h.eb; h.h = b.title.replace(/\s*\n\s*/g, ' '); h.p = b.text ?? h.p; h.cta = b.cta ?? h.cta; h.tag = b.tag ?? h.tag;
  });
};
