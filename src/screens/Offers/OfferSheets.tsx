import React, {useState} from 'react';
import {BrandTile, Button, Coin, Gradient, ProgressBar, Text} from '../../components/atoms';
import {EmptyState, FormField, ListItem, Row} from '../../components/molecules';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {APP_SETTINGS, BOOSTERS, BRANDS, MERCHANTS, OFFERS, PRODUCTS, VOUCHER_BRANDS} from '../../data/catalog';
import {selectCoins, selectExpiry} from '../../features/rewards/selectors';
import {useAppSelector} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {size} from '../../theme';
import {demoValue} from '../../utils/demo';
import {coinValue, fmt, fmtDate, inr} from '../../utils/format';
import {RULES, SILVER, silverPct} from '../../utils/rules';
import {messages} from '../../utils/validators';

/** Only for the demo's own boosters. The server's boosters carry their id (sid). */
const BOOSTER_IDS: Record<string, string> = {blk: 'grocery', htl: 'travel', hp: 'fuel'};

const Journey = ({coins, add}: {coins: number; add: number}) => (
  <>
    <Text variant="tiny" color="muted">YOUR SILVER JOURNEY</Text>
    <Text variant="title">{fmt(coins)} → {fmt(coins + add)}</Text>
    <ProgressBar pct={silverPct(coins + add)} />
    <Text color="copperHi">
      {coins >= SILVER ? 'Silver already unlocked' : coins + add >= SILVER ? 'This transaction unlocks your Silver Coin!' : `After this: only ${fmt(SILVER - coins - add)} Coins to Silver`}
    </Text>
  </>
);

const Gone = ({onClose}: {onClose: () => void}) => <SheetLayout onClose={onClose}><EmptyState text="This is not available any more." action="Close" onAction={onClose} /></SheetLayout>;

export const OfferSheet = ({navigation, route}: ScreenProps<'OfferSheet'>) => {
  const coins = useAppSelector(selectCoins);
  const {id, booster, first} = route.params;
  const base = OFFERS.find(o => o.id === id);
  const boost = booster ? BOOSTERS.find(b => b.id === id) : undefined;
  if (!base) {return <Gone onClose={() => navigation.goBack()} />;}
  const welcome = APP_SETTINGS.welcomeOffer;
  const spend = first ? welcome.denomination : boost?.spend ?? base.spend;
  const save = first ? welcome.save : boost?.save ?? base.save;
  const earn = first ? welcome.coins : boost?.coins ?? base.coins;
  const title = `${boost?.title ?? BRANDS[id].n} ${inr(spend)}`;
  const bill = BRANDS[id].c === 'Bills';
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      {base.gc ? <Gradient name="night" decorated><Text variant="h2" color="white">  {BRANDS[id].n}</Text><Text color="white">  GIFT CARD</Text></Gradient> : null}
      <ListItem left={<BrandTile id={id} />} title={title} sub={`${BRANDS[id].c}${base.gc ? ' · Gift card' : ''}${base.partner ? ' · Sponsored' : ''}`} />
      <Row label="Partner value" value={inr(spend)} /><Row label="Your saving" value={inr(save)} tone="good" />
      <Row label="You pay" value={inr(spend - save)} /><Row label="Coins you can earn" value={fmt(earn)} tone="copperHi" />
      <Journey coins={coins} add={earn} />
      <Text variant="small" color="muted">{base.gc ? 'Gift card code arrives instantly in My Orders. ' : ''}Coins credit once the partner confirms your payment.{base.validTill ? ` Valid till ${fmtDate(Date.parse(base.validTill))}.` : ''}</Text>
      <Button label={`BUY NOW · ${inr(spend - save)}`} onPress={() => {
        if (bill) {navigation.replace('Bills'); return;}
        navigation.replace('Payment', {request: {kind: base.gc ? 'giftcard' : 'offer', title: base.gc ? `${BRANDS[id].n} Gift Card ${inr(spend)}` : title, brand: id, amount: spend - save, coins: earn,
          server: first ? {purpose: 'first_transaction'} : booster ? {purpose: 'booster', booster: boost?.sid ?? BOOSTER_IDS[id] ?? id} : {purpose: 'offer', offer: id}}});
      }} />
    </SheetLayout>
  );
};

export const ProductSheet = ({navigation, route}: ScreenProps<'ProductSheet'>) => {
  const coins = useAppSelector(selectCoins);
  const p = PRODUCTS.find(x => x.n === route.params.name);
  if (!p) {return <Gone onClose={() => navigation.goBack()} />;}
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">{p.n}</Text>
      <Text variant="h2">{inr(p.p)} <Text color="faint">{inr(p.m)}</Text></Text>
      <Row label="You save" value={inr(p.m - p.p)} tone="good" /><Row label="Coins you earn" value={fmt(p.c)} tone="copperHi" />{p.delivery ? <Row label="Delivery" value={p.delivery} /> : null}
      <Journey coins={coins} add={p.c} />
      <Button label={`BUY NOW · ${inr(p.p)}`} onPress={() => navigation.replace('Payment', {request: {kind: 'product', title: p.n, brand: null, amount: p.p, coins: p.c, server: {purpose: 'product', productName: p.n}}})} />
    </SheetLayout>
  );
};

export const MerchantSheet = ({navigation, route}: ScreenProps<'MerchantSheet'>) => {
  const m = MERCHANTS.find(x => x.n === route.params.name);
  const [amount, setAmount] = useState(demoValue('1000'));
  const [error, setError] = useState<string | null>(null);
  if (!m) {return <Gone onClose={() => navigation.goBack()} />;}
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">{m.n}</Text>
      <Text color="muted">{m.c} · {m.d}</Text>
      <Row label={m.minSpend ? `Saving on ${inr(m.minSpend)}+` : 'You save'} value={inr(m.save)} tone="good" /><Row label="Coins you earn" value={fmt(m.coins)} tone="copperHi" />
      <FormField label="Amount to pay" keyboardType="number-pad" value={amount} error={error} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setError(null);}} />
      <Button label="PAY AT STORE" onPress={() => {
        if (!(Number(amount) >= 1)) {setError(messages.amount); return;}
        navigation.replace('Payment', {request: {kind: 'merchant', title: m.n, brand: null, amount: Number(amount), coins: m.coins, server: {purpose: 'merchant', merchantName: m.n, amount: Number(amount)}}});
      }} />
    </SheetLayout>
  );
};

export const RedeemSheet = ({navigation}: ScreenProps<'RedeemSheet'>) => {
  const coins = useAppSelector(selectCoins);
  const expiry = useAppSelector(selectExpiry);
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <ListItem left={<Coin s={size.coinLg} />} title={`${fmt(coins)} Coins`} sub={`${inr(coinValue(coins))} value · ${RULES.coinsPerRupee} Coins = ₹1`} />
      {expiry.next.coins ? <Text color="amber">{fmt(expiry.next.coins)} Coins expire in {expiry.next.days} days. Oldest Coins are used first.</Text> : null}
      <ListItem icon="gift" tone="pink" title="Gift vouchers" sub={VOUCHER_BRANDS.slice(0, 3).map(b => BRANDS[b].n).join(', ')} onPress={() => navigation.replace('Vouchers')} />
      <ListItem icon="shop" tone="teal" title="Use at checkout" sub={`Pay up to ${RULES.coinCapPct}% of any order with Coins`} onPress={() => navigation.popTo('Tabs', {screen: 'Shop'})} />
      <ListItem icon="receipt" tone="amber" title="Coin ledger" sub="See every Coin earned, used and expiring" onPress={() => navigation.replace('Ledger')} />
      <ListItem icon="target" tone="violet" title="Save for Silver and Gold" sub="Keep building toward your KAMALO Coin" onPress={() => navigation.popTo('Tabs', {screen: 'Fincado'})} />
    </SheetLayout>
  );
};
