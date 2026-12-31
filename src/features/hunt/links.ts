import {BOOSTERS} from '../../data/catalog';
import type {LinkTarget} from '../../types/models';

const shop: LinkTarget = {screen: 'Tabs', params: {screen: 'Shop'}};
/** The server's names for screens, in a clue. */
const CLUES: Record<string, LinkTarget> = {
  bills: {screen: 'Bills'}, recharge: {screen: 'Bills'}, recharges: {screen: 'Bills'},
  shops: {screen: 'Scanner'}, scan: {screen: 'Scanner'},
  shop: shop, offers: shop, giftcards: shop, gift_cards: shop, store: shop, boosters: shop, booster: shop,
  invite: {screen: 'ReferSheet'}, referral: {screen: 'ReferSheet'}, refer: {screen: 'ReferSheet'},
};
/** Undefined for a screen this app does not know. The clue is then shown without a button. */
export const clueLink = (screen: string): LinkTarget | undefined => (Object.hasOwn(CLUES, screen) ? CLUES[screen] : undefined);

/** Where an open step of the daily goal is done. */
export const stepLink = (id: string): LinkTarget | undefined => {
  if (id === 'invite') {return {screen: 'ReferSheet'};}
  if (id === 'booster') {return BOOSTERS[0] ? {screen: 'OfferSheet', params: {id: BOOSTERS[0].id, booster: true}} : shop;}
  return id === 'txn' || id === 'coins' ? shop : undefined;
};
