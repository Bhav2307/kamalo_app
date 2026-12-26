/**
 * Puts the server's catalogue into the lists the screens already read (data/catalog.ts).
 * A list the server sent empty, or did not send, is left as it is, so the app always has something to show.
 */
import {AUTO_CATEGORIES, BILLERS, BOOSTERS, BRANDS, FAQ, HERO, MERCHANTS, OFFERS, PLANS, PRODUCTS, TICKET_TOPICS, VOUCHER_BRANDS, VOUCHER_VALUES} from '../../data/catalog';

export interface ServerOffer {id: string; brand: string; category: string; spend: number; save: number; coins: number; giftcard: boolean; sponsored: boolean; letter: string; cta: string}
interface ServerBooster {id: string; title: string; multiplier: string; spend: number; save: number; coins: number; ends_in_days: number; cta: string; offer: ServerOffer}
interface ServerBanner {id: string; kicker?: string; title: string; text?: string; tag?: string; cta?: string}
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
}

const swap = <T>(list: T[], next: T[] | undefined) => {if (next?.length) {list.splice(0, list.length, ...next);}};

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
  // Only the words of a slide change. Its colour and its button action stay with the app.
  (c.banners ?? []).forEach(b => {
    const h = HERO.find(x => x.k === b.id) as {eb: string; h: string; p: string; cta: string; tag: string} | undefined;
    if (!h || !b.kicker) {return;}
    h.eb = b.kicker ?? h.eb; h.h = b.title.replace(/\s*\n\s*/g, ' '); h.p = b.text ?? h.p; h.cta = b.cta ?? h.cta; h.tag = b.tag ?? h.tag;
  });
};
