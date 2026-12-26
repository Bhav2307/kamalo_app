import {Ledger, Mandate, Notice, Preset, Transaction, WalletTxn} from '../types/models';
import {randomDigits, uid} from '../utils/format';
import {addLot, DAY, emptyLedger, LIFE_DAYS} from '../utils/rules';
import {PRESETS} from './catalog';

export const seedLedger = (preset: Preset, now = Date.now()): Ledger => {
  const total = PRESETS[preset].coins;
  if (preset === 'new') {return addLot(emptyLedger(), 1000, 'Welcome bonus', now - 3600000, 'bonus');}
  const src = ['HP Pay fuel', 'Amazon gift card', 'Blinkit groceries', 'Electricity bill', 'Swiggy order'];
  const chunks: [number, number][] = preset === 'expiring'
    ? [[1500, LIFE_DAYS - 5], [Math.round((total - 1500) * 0.4), 60], [Math.round((total - 1500) * 0.35), 30], [0, 6]]
    : [[Math.round(total * 0.3), 68], [Math.round(total * 0.25), 52], [Math.round(total * 0.2), 35], [Math.round(total * 0.15), 18], [0, 4]];
  chunks[chunks.length - 1][0] = total - chunks.slice(0, -1).reduce((s, c) => s + c[0], 0);
  let l = emptyLedger();
  chunks.forEach(([amt, ago], i) => {
    if (amt > 0) {l = addLot(l, amt, src[i % src.length], now - ago * DAY - 3600000 * (i + 2));}
  });
  // one past debit on the oldest lot, so that the ledger shows a "used" line
  const first = l.lots[0];
  const extra = 500;
  l = {
    lots: l.lots.map(x => (x.id === first.id ? {...x, amt: x.amt + extra} : x)),
    entries: [
      ...l.entries.map(e => (e.lots[0].id === first.id ? {...e, coins: e.coins + extra} : e)),
      {id: uid('LG'), ts: first.earned + 9 * DAY, kind: 'burn' as const, coins: -extra, desc: 'Used at checkout · Swiggy', lots: [{id: first.id, used: extra}]},
    ].sort((a, b) => b.ts - a.ts),
  };
  return l;
};

export const seedTransactions = (preset: Preset, now = Date.now()): Transaction[] => {
  if (preset === 'new') {return [];}
  const t = (days: number) => now - days * DAY;
  return [
    {id: uid('TX'), ts: t(0.2), kind: 'giftcard', title: 'Amazon Gift Card ₹1,000', brand: 'amz', amount: 975, coins: 1500, status: 'success', method: 'UPI', code: 'DEMO-K2QX-9HLM', pin: '000000', revealed: true},
    {id: uid('TX'), ts: t(1.1), kind: 'offer', title: 'HP Pay fuel', brand: 'hp', amount: 1980, coins: 2000, status: 'success', method: 'Visa •• 4417'},
    {id: uid('TX'), ts: t(2.3), kind: 'giftcard', title: 'Swiggy Gift Card ₹500', brand: 'swg', amount: 460, coins: 700, status: 'refund_pending', method: 'UPI', reason: 'Bank did not confirm the payment in time'},
    {id: uid('TX'), ts: t(4), kind: 'bill', title: 'Electricity bill · UPPCL (Urban)', brand: 'ele', amount: 2480, coins: 1240, status: 'success', method: 'UPI', ref: `BBPS${randomDigits(10)}`},
    {id: uid('TX'), ts: t(8), kind: 'giftcard', title: 'PVR INOX Gift Card ₹500', brand: 'pvr', amount: 450, coins: 0, status: 'refunded', method: 'Netbanking', reason: 'Gift card issue failed at partner'},
    {id: uid('TX'), ts: t(12), kind: 'product', title: 'Wireless Earbuds Pro', brand: null, amount: 1499, coins: 500, status: 'success', method: 'UPI'},
  ];
};

export const seedNotices = (now = Date.now()): Notice[] => {
  const t = (hours: number) => now - hours * 3600000;
  return [
    {id: uid('N'), ts: t(0.5), cat: 'offers', title: 'Grocery Booster is live', body: 'Earn 3X Coins on Blinkit till Wednesday.', read: false, link: {screen: 'OfferSheet', params: {id: 'blk', booster: true}}},
    {id: uid('N'), ts: t(3), cat: 'coins', title: 'Coins expiring soon', body: 'Some of your Coins expire soon. Oldest Coins are used first.', read: false, link: {screen: 'Ledger'}},
    {id: uid('N'), ts: t(20), cat: 'auto', title: 'Electricity bill tomorrow', body: '₹2,500 will be auto-paid. You will earn 1,250 Coins.', read: true, link: {screen: 'Tabs', params: {screen: 'Auto'}}},
    {id: uid('N'), ts: t(30), cat: 'payments', title: 'Refund initiated', body: '₹460 for your Swiggy order is on its way back.', read: true, link: {screen: 'Orders'}},
  ];
};

export const seedWallet = (preset: Preset, now = Date.now()): {bal: number; txns: WalletTxn[]} =>
  preset === 'new' ? {bal: 0, txns: []} : {
    bal: 1250,
    txns: [{id: uid('W'), ts: now - 3 * DAY, title: 'Added from UPI', amt: 2000}, {id: uid('W'), ts: now - 2 * DAY, title: 'Paid · Sharma Kirana Store', amt: -750}],
  };

export const seedMandates = (preset: Preset, now = Date.now()): Mandate[] =>
  preset === 'new' ? [] : ([['Fuel', 5000, '5 Nov'], ['Electricity', 2500, '8 Nov'], ['OTT', 999, '12 Nov']] as const).map(([n, amt, next]) => ({
    id: uid('UMN'), n, amt, on: true, next, history: [30, 60].map(d => ({ts: now - d * DAY, amt, ok: true})),
  }));
