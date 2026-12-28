/** In-app stand-in for a server. Response shapes follow the log entries of the original app. */
import {APP_SETTINGS, APP_CONFIG, BANKS, HOME_CONTENT, LIMITS, PAY_LIMITS, BOOSTERS, BRANDS, HERO, INTERESTS, LANGUAGES, LENDERS, LOANS, MART_CATEGORIES, OFFERS, SHOP_CATEGORIES, SYNONYMS, VOUCHER_BRANDS, VOUCHER_VALUES} from '../data/catalog';
import {GOLD, LIFE_DAYS, RULES, SILVER} from '../utils/rules';
import {randomDigits, uid} from '../utils/format';

export const mockControls = {latency: 'normal' as 'fast' | 'normal' | 'slow', fail: false, failPayments: false, scale: 1};
const delays = {fast: 90, normal: 380, slow: 1700};

const reply = (status: number, data: unknown) => ({ok: status >= 200 && status < 300, status, json: async () => data});

export const mockFetch = async (url: string, init: RequestInit = {}) => {
  const path = url.replace(/^https?:\/\/[^/]+/, '');
  const route = path.split('?')[0];
  const body = init.body ? JSON.parse(init.body as string) : {};
  await new Promise<void>(r => setTimeout(() => r(), (delays[mockControls.latency] + Math.random() * 220) * mockControls.scale));
  if (mockControls.fail) {
    return reply(503, {error: 'SERVICE_UNAVAILABLE', message: 'Upstream did not respond in time', retryable: true});
  }
  const get = init.method === 'GET';
  if (get && route === '/v1/home/banners') {return reply(200, {items: HERO.map((h, i) => ({id: h.k, rank: i + 1, title: h.h, tag: h.tag}))});}
  if (get && route === '/v1/offers/hot') {return reply(200, {items: OFFERS.map(o => ({id: o.id, brand: BRANDS[o.id].n, spend: o.spend, save: o.save, coins: o.coins, sponsored: !!o.partner}))});}
  if (get && route === '/v1/offers/boosters') {return reply(200, {items: BOOSTERS.map(b => ({id: b.id, title: b.title, multiplier: b.mult, coins: b.coins, ends_in_days: b.ends}))});}
  if (get && route === '/v1/config') {
    return reply(200, {
      rules: {silver: SILVER, gold: GOLD, life_days: LIFE_DAYS, coins_per_rupee: RULES.coinsPerRupee, coin_cap_pct: RULES.coinCapPct, upi_merchant_pct: RULES.upiMerchantPct, upi_person_pct: RULES.upiPersonPct, auto_pct: RULES.autoPct},
      limits: {min_kyc: {wallet_monthly: LIMITS.walletMonthly}, full_kyc: {wallet_balance: LIMITS.walletBalance}, upi_per_payment: PAY_LIMITS.upiPerPayment, wallet_min_topup: PAY_LIMITS.walletMinTopup},
      city: APP_CONFIG.city, interests: INTERESTS, banks: BANKS, lenders: LENDERS, loans: LOANS,
      auto_limits: {min: APP_SETTINGS.autoLimits.min, max: APP_SETTINGS.autoLimits.max, start_after_days: APP_SETTINGS.autoLimits.startAfterDays, valid_days: APP_SETTINGS.autoLimits.validDays, max_debit_multiplier: RULES.mandateMaxMult},
      loan_form: {employment_types: APP_SETTINGS.loanForm.employment, salary_dates: APP_SETTINGS.loanForm.salaryDates, funding_stages: APP_SETTINGS.loanForm.stages},
      chat_suggestions: APP_SETTINGS.chatSuggestions,
      languages: LANGUAGES.map(([code, name, sub]) => ({code, name, sub})),
      quick_amounts: APP_SETTINGS.quickAmounts, business_categories: APP_SETTINGS.businessCategories,
      support: {grievance_email: APP_SETTINGS.support.email, grievance_hours: APP_SETTINGS.support.hours, grievance_officer: APP_SETTINGS.support.officer},
      links: {referral_base_url: APP_SETTINGS.links.referralBase, shop_base_url: APP_SETTINGS.links.shopBase, share_text: APP_SETTINGS.links.shareText},
      welcome_offer: {offer_id: APP_SETTINGS.welcomeOffer.offerId, denomination: APP_SETTINGS.welcomeOffer.denomination, save: APP_SETTINGS.welcomeOffer.save, coins: APP_SETTINGS.welcomeOffer.coins},
    });
  }
  if (get && route === '/v1/home/content') {
    const steps = (ids: string[], titles: string[]) => titles.map((title, i) => ({id: ids[i], title}));
    const d = HOME_CONTENT.deal;
    return reply(200, {
      ticker: HOME_CONTENT.ticker.map((text, i) => ({id: `t${i + 1}`, text})),
      hunt: {reward_coins: HOME_CONTENT.hunt.reward, steps: steps(['signin', 'txn', 'invite', 'auto'], HOME_CONTENT.hunt.steps)},
      drive: {reward_coins: HOME_CONTENT.drive.reward, steps: steps(['open', 'txn', 'invite', 'share'], HOME_CONTENT.drive.steps)},
      deal_of_the_day: d ? {offer_id: d.offerId, title: d.title, text: d.text, cta: d.cta} : null,
      welcome_bonus_coins: HOME_CONTENT.welcomeBonus,
    });
  }
  if (get && route === '/v1/catalog/categories') {return reply(200, {shop: SHOP_CATEGORIES, mart: MART_CATEGORIES, synonyms: SYNONYMS});}
  if (get && route === '/v1/rewards/balance') {return reply(200, {status: 'OK'});}
  if (get && route === '/v1/catalog/giftcards') {return reply(200, {items: VOUCHER_BRANDS.map(b => ({brand: b, denominations: VOUCHER_VALUES}))});}
  if (get && route.startsWith('/v1/lending/products/')) {return reply(200, {eligible: true});}
  if (get && route === '/v1/bbps/bills') {
    return reply(200, {amount: Math.round((800 + Math.random() * 2600) / 10) * 10, due_in_days: 3 + Math.floor(Math.random() * 9), customer: 'T••• U•••'});
  }
  switch (route) {
    case '/v1/auth/otp/send': return reply(200, {request_id: uid('OTP'), expires_in: 300});
    case '/v1/auth/otp/verify':
      return (body.otp ?? body.code) === '000000' ? reply(401, {error: 'OTP_INVALID', message: 'That code is incorrect. Check the SMS and try again.'}) : reply(200, {token: uid('mock-token-')});
    case '/v1/payments/intents': return reply(201, {intent_id: uid('PI'), status: 'PROCESSING'});
    case '/v1/payments/confirm':
      return mockControls.failPayments || body.outcome === 'failure'
        ? reply(402, {status: 'FAILED', reason: 'BANK_TIMEOUT', refund: 'AUTO_INITIATED'})
        : reply(200, {status: 'SUCCESS', coins_credited: body.coins ?? 0});
    case '/v1/rewards/redeem': return reply(201, {voucher_id: uid('VC'), status: 'ISSUED'});
    case '/v1/kyc/pan/verify': return reply(200, {status: 'VALID', name_match: true});
    case '/v1/kyc/aadhaar/otp': return reply(200, {txn_id: uid('AA')});
    case '/v1/kyc/aadhaar/verify': return reply(200, {liveness_token: uid('LT')});
    case '/v1/merchants': return reply(201, {name: body.name, offers: []});
    case '/v1/kyc/liveness': return reply(200, {liveness: 'PASS', face_match: 0.97});
    case '/v1/cards': return reply(201, {card_id: uid('CD'), status: 'ACTIVE', number: `6${randomDigits(15)}`, cvv: String(100 + Math.floor(Math.random() * 900)), expiry: '10/31'});
    case '/v1/merchants/offers': return reply(201, {offer_id: uid('MO'), status: 'LIVE'});
    case '/v1/support/tickets': return reply(201, {status: 'OPEN', ticket_id: `TKT${randomDigits(6)}`});
    case '/v1/upi/mandates/intent': return reply(201, {status: 'AWAITING_APPROVAL'});
    case '/v1/upi/qr/resolve': return reply(200, {});
    default: return reply(404, {error: 'NOT_FOUND', message: `No mock for ${route}`});
  }
};
