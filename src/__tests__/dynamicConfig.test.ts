import {applyCatalog} from '../features/home/catalog';
import {BANKS, HERO, INTERESTS, LANGUAGES, LOANS, SHOP_CATEGORIES, SYNONYMS} from '../data/catalog';
import {gradients} from '../theme';
import {applyRules, coinDiscount, RULES, SILVER, silverPct} from '../utils/rules';

describe('server-driven config', () => {
  BANKS.push('Bank One'); SHOP_CATEGORIES.push('Hot'); SYNONYMS.gas = 'fuel';
  LOANS.push({key: 'p', name: 'P', hint: '', min: 1, max: 2, rate: [1], fee: [1], tenures: [1], kyc: 'min'});
  const keep = {banks: [...BANKS], shop: [...SHOP_CATEGORIES], loans: [...LOANS], interests: [...INTERESTS], langs: [...LANGUAGES], syn: {...SYNONYMS}, hero: HERO.map(h => ({...h}))};
  afterEach(() => {
    BANKS.splice(0, BANKS.length, ...keep.banks); SHOP_CATEGORIES.splice(0, SHOP_CATEGORIES.length, ...keep.shop); LOANS.splice(0, LOANS.length, ...keep.loans);
    INTERESTS.splice(0, INTERESTS.length, ...keep.interests); LANGUAGES.splice(0, LANGUAGES.length, ...keep.langs);
    Object.keys(SYNONYMS).forEach(k => delete SYNONYMS[k]); Object.assign(SYNONYMS, keep.syn);
    HERO.splice(0, HERO.length, ...keep.hero);
    applyRules({silver: 30000, gold: 16000, life_days: 90, coins_per_rupee: 100, coin_cap_pct: 10, upi_merchant_pct: 50, upi_person_pct: 20, auto_pct: 50});
  });

  it('replaces lists and rules from the server', () => {
    applyCatalog({
      config: {rules: {silver: 20000, coin_cap_pct: 20}, banks: ['PNB'], interests: ['Fuel', 'Food'], languages: [{code: 'en', name: 'English'}]},
      categories: {shop: ['Hot', 'Fuel'], synonyms: {petrol: 'fuel'}},
    });
    expect(BANKS).toEqual(['PNB']);
    expect(SHOP_CATEGORIES).toEqual(['Hot', 'Fuel']);
    expect(SYNONYMS).toEqual({petrol: 'fuel'});
    expect(LANGUAGES).toEqual([['en', 'English', 'English']]);
    expect(SILVER).toBe(20000);
    expect(silverPct(10000)).toBe(50);
    expect(coinDiscount(1000, 99999)).toBe(200);
  });

  it('keeps what it has when the server sends nothing or junk', () => {
    applyCatalog({config: {banks: [], rules: {silver: -5, life_days: NaN as unknown as number}, loans: [{key: 'x'} as never]}, categories: {shop: [], synonyms: {}}});
    expect(BANKS).toEqual(keep.banks);
    expect(SHOP_CATEGORIES).toEqual(keep.shop);
    expect(SYNONYMS).toEqual(keep.syn);
    expect(LOANS).toEqual(keep.loans);
    expect(SILVER).toBe(30000);
    expect(RULES.coinCapPct).toBe(10);
  });

  it('takes a known banner colour and action only', () => {
    applyCatalog({banners: [{id: 'fuel', kicker: 'k', title: 't', color: 'emerald', action: 'tab:Shop'}, {id: 'diwali', kicker: 'k', title: 't', color: 'nope'}]});
    expect(HERO.find(h => h.k === 'fuel')).toMatchObject({g: 'emerald', a: 'tab:Shop'});
    expect(Object.keys(gradients)).toContain(HERO.find(h => h.k === 'diwali')?.g);
  });
});
