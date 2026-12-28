import {applyCatalog, applyPayMethods} from '../features/home/catalog';
import {PAY_METHODS, HOME_CONTENT, LIMITS} from '../data/catalog';
import {toCommunity} from '../features/sync/mappers';
import autoReducer, {autoActions, autoFor} from '../features/auto/slice';
import {mockFetch} from '../services/mockServer';

const step = (id: string, title: string) => ({id, title});
const four = ['a', 'b', 'c', 'd'].map(x => step(x, `Step ${x}`));

describe('server-driven home content', () => {
  const keep = JSON.parse(JSON.stringify({content: HOME_CONTENT, limits: LIMITS, methods: PAY_METHODS}));
  afterEach(() => {
    Object.assign(HOME_CONTENT, JSON.parse(JSON.stringify(keep.content)));
    Object.assign(LIMITS, keep.limits);
    PAY_METHODS.splice(0, PAY_METHODS.length, ...keep.methods);
  });

  it('replaces the ticker, hunt, drive, deal and welcome bonus', () => {
    applyCatalog({content: {
      ticker: [{id: 't1', text: 'Only one'}], hunt: {reward_coins: 1500, steps: four}, drive: {reward_coins: 2500, steps: four},
      deal_of_the_day: {offer_id: 'amz', title: 'Deal', text: 'Amazon deal', cta: 'GO'}, welcome_bonus_coins: 1200,
    }});
    expect(HOME_CONTENT.ticker).toEqual(['Only one']);
    expect(HOME_CONTENT.hunt).toEqual({reward: 1500, steps: ['Step a', 'Step b', 'Step c', 'Step d']});
    expect(HOME_CONTENT.drive.reward).toBe(2500);
    expect(HOME_CONTENT.deal).toEqual({offerId: 'amz', title: 'Deal', text: 'Amazon deal', cta: 'GO'});
    expect(HOME_CONTENT.welcomeBonus).toBe(1200);
  });

  it('keeps the built-in content for empty, short or invalid data', () => {
    applyCatalog({content: {
      ticker: [], hunt: {reward_coins: -1, steps: four.slice(0, 3)}, drive: {steps: [...four.slice(0, 3), step('x', '')]},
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
    const s = autoReducer(autoFor('active'), autoActions.applyCommunity(c));
    expect(s.community).toEqual(c);
  });

  it('is what the built-in mock answers, so offline mode matches the contract', async () => {
    const res = await mockFetch('/v1/home/content', {method: 'GET'});
    const body = (await res.json()) as {ticker: unknown[]; hunt: {steps: unknown[]}; drive: {steps: unknown[]}; deal_of_the_day: {offer_id: string}};
    expect(body.ticker).toHaveLength(6);
    expect(body.hunt.steps).toHaveLength(4);
    expect(body.drive.steps).toHaveLength(4);
    expect(body.deal_of_the_day.offer_id).toBe('hp');
  });
});
