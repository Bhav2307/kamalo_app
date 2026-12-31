import {applyCatalog, applyPayMethods} from '../features/home/catalog';
import {BRANDS, PAY_METHODS, HOME_CONTENT, LIMITS} from '../data/catalog';
import {toCommunity} from '../features/sync/mappers';
import autoReducer, {autoActions} from '../features/auto/slice';

describe('server-driven home content', () => {
  BRANDS.amz = {n: 'Amazon', c: 'Shopping', i: 'A'};
  Object.assign(HOME_CONTENT, {ticker: ['Old line'], deal: {offerId: 'amz', title: 'Old', text: '', cta: 'GO'}, welcomeBonus: 5});
  const keep = JSON.parse(JSON.stringify({content: HOME_CONTENT, limits: LIMITS, methods: PAY_METHODS}));
  afterEach(() => {
    Object.assign(HOME_CONTENT, JSON.parse(JSON.stringify(keep.content)));
    Object.assign(LIMITS, keep.limits);
    PAY_METHODS.splice(0, PAY_METHODS.length, ...keep.methods);
  });

  it('replaces the ticker, deal and welcome bonus', () => {
    applyCatalog({content: {
      ticker: [{id: 't1', text: 'Only one'}],
      deal_of_the_day: {offer_id: 'amz', title: 'Deal', text: 'Amazon deal', cta: 'GO'}, welcome_bonus_coins: 1200,
    }});
    expect(HOME_CONTENT.ticker).toEqual(['Only one']);
    expect(HOME_CONTENT.deal).toEqual({offerId: 'amz', title: 'Deal', text: 'Amazon deal', cta: 'GO'});
    expect(HOME_CONTENT.welcomeBonus).toBe(1200);
  });

  it('keeps what it has for empty, short or invalid data', () => {
    applyCatalog({content: {
      ticker: [],
      deal_of_the_day: {offer_id: 'unknown', title: 'Deal', text: '', cta: ''}, welcome_bonus_coins: 0,
    }});
    expect(HOME_CONTENT).toEqual(keep.content);
  });

  it('hides the deal when the server sends null, and keeps it when the key is missing', () => {
    applyCatalog({content: {ticker: [{id: 't', text: 'x'}]}});
    expect(HOME_CONTENT.deal).not.toBeNull();
    applyCatalog({content: {deal_of_the_day: null}});
    expect(HOME_CONTENT.deal).toBeNull();
  });

  it('takes at most 10 ticker lines', () => {
    applyCatalog({content: {ticker: Array.from({length: 14}, (_, i) => ({id: `t${i}`, text: `Line ${i}`}))}});
    expect(HOME_CONTENT.ticker).toHaveLength(10);
  });

  it('takes the wallet limits from the config, positive numbers only', () => {
    applyCatalog({config: {limits: {min_kyc: {wallet_monthly: 25000}, full_kyc: {wallet_balance: -3}}}});
    expect(LIMITS).toEqual({walletMonthly: 25000, walletBalance: 200000});
  });

  it('shows payment methods in the server order, drops unknown ids, and marks disabled ones', () => {
    applyPayMethods([{id: 'netbanking', label: 'Net banking'}, {id: 'crypto', label: 'No'}, {id: 'wallet', enabled: false, note: 'Min KYC required'}, {id: 'upi'}]);
    expect(PAY_METHODS).toEqual([
      {id: 'netbanking', label: 'Net banking', enabled: true},
      {id: 'wallet', label: 'KAMALO Wallet', enabled: false, note: 'Min KYC required'},
      {id: 'upi', label: 'UPI', enabled: true},
    ]);
    applyPayMethods([]);
    expect(PAY_METHODS).toHaveLength(3);
  });

  it('maps the community numbers, and a new user gets zeros', () => {
    const c = toCommunity({invited: 3, active_this_month: 1, community_coins: 90, month: {spending: 500, auto_coins: 250, community_coins: 90, total_coins: 340}});
    expect(c).toEqual({invited: 3, active: 1, coins: 90, month: {spending: 500, autoCoins: 250, communityCoins: 90, total: 340}});
    expect(toCommunity({} as never).month.total).toBe(0);
    const s = autoReducer(undefined, autoActions.applyCommunity(c));
    expect(s.community).toEqual(c);
  });
});
