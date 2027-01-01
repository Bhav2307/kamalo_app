import React, {memo, useMemo, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {BrandTile, Button, Chip, Coin, IconBox, Text} from '../../components/atoms';
import {Card, EmptyState, ListItem, Segmented, Stat, StatRow} from '../../components/molecules';
import {ListLayout} from '../../components/templates/ListLayout';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {BRANDS, VOUCHER_BRANDS, voucherValues} from '../../data/catalog';
import {selectCoins, selectExpiry, selectLedger, selectTotals} from '../../features/rewards/selectors';
import {redeem} from '../../features/rewards/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {space, size} from '../../theme';
import type {LedgerEntry, Lot} from '../../types/models';
import {coinValue, fmt, fmtDate, fmtDateTime, inr} from '../../utils/format';
import {daysTo, LIFE_DAYS, planBurn, RULES, SILVER} from '../../utils/rules';

const KIND = {earn: 'Earned', bonus: 'Bonus', burn: 'Used', expire: 'Expired'} as const;

const EntryRow = memo(({entry: e}: {entry: LedgerEntry}) => (
  <ListItem left={<IconBox name={e.coins > 0 ? 'plus' : 'clock'} tone={e.coins > 0 ? 'good' : 'rose'} s={size.back} />} title={e.desc} sub={`${KIND[e.kind]}${e.referral ? ' · Referral' : ''} · ${fmtDateTime(e.ts)}`}
    right={<Text variant="title" color={e.coins > 0 ? 'good' : 'rose'}>{e.coins > 0 ? '+' : ''}{fmt(e.coins)}</Text>} />
));
const LotRow = memo(({lot: l, first}: {lot: Lot; first: boolean}) => (
  <Card>
    <View style={styles.between}><Text variant="bodyBold">{l.src}</Text><Text variant="title">{fmt(l.left)}</Text></View>
    <Text variant="small" color={daysTo(l.exp) <= 7 ? 'bad' : 'muted'}>of {fmt(l.amt)} · expires {fmtDate(l.exp)}{first ? ' · Used first' : ''}</Text>
  </Card>
));
const ledgerKey = (x: LedgerEntry | Lot) => ('kind' in x ? `entry${x.id}` : `lot${x.id}`);
const ledgerRow = ({item, index}: {item: LedgerEntry | Lot; index: number}) => ('kind' in item ? <EntryRow entry={item} /> : <LotRow lot={item} first={index === 0} />);

export const LedgerScreen = ({navigation}: ScreenProps<'Ledger'>) => {
  const t = useT();
  const ledger = useAppSelector(selectLedger);
  const coins = useAppSelector(selectCoins);
  const totals = useAppSelector(selectTotals);
  const expiry = useAppSelector(selectExpiry);
  const [view, setView] = useState('History');
  const lots = useMemo(() => ledger.lots.filter(l => l.left > 0).sort((a, b) => a.exp - b.exp), [ledger.lots]);
  const history = view === 'History';
  return (
    <ListLayout<LedgerEntry | Lot> title={t('Coin ledger')} onBack={() => navigation.goBack()} data={history ? ledger.entries : lots} keyOf={ledgerKey} renderItem={ledgerRow} gap="lg"
      empty={history ? undefined : <EmptyState text="No Coins to show." />} after={<Button variant="link" label={t('How Coins work')} onPress={() => navigation.navigate('HowCoins')} />}>
      <Card>
        <Text variant="eyebrow" color="copperHi">AVAILABLE COINS</Text>
        <Text variant="big">{fmt(coins)}</Text>
        <Text color="muted">{inr(coinValue(coins))} · {RULES.coinsPerRupee} Coins = ₹1</Text>
        <StatRow><Stat plain label="Earned" value={fmt(totals.earned)} tone="good" /><Stat plain label="Used" value={fmt(totals.used)} tone="rose" /><Stat plain label="Expired" value={fmt(totals.expired)} tone="muted" /></StatRow>
        {expiry.next.coins ? <ListItem title={`${fmt(expiry.next.coins)} Coins expire in ${expiry.next.days} days`} right={<Button small label="USE" onPress={() => navigation.navigate('Vouchers')} />} /> : null}
      </Card>
      <Button label={t('Send Coins')} icon="send" disabled={!coins} onPress={() => navigation.navigate('SendCoins')} />
      <Button variant="link" label={t('Coin transfers')} onPress={() => navigation.navigate('CoinTransfers')} />
      <Segmented options={['History', 'Coin lots (FIFO)']} value={view} onChange={setView} />
    </ListLayout>
  );
};

export const HowCoinsScreen = ({navigation}: ScreenProps<'HowCoins'>) => {
  const t = useT();
  const [open, setOpen] = useState(-1);
  const qa = [
    ['What are KAMALO Coins?', `Reward Coins you earn on eligible payments. ${RULES.coinsPerRupee} Coins = ₹1.`],
    ['Do Coins expire?', `Yes, ${LIFE_DAYS} days after you earn them. The oldest are used first.`],
    ['How much can I pay with Coins?', `Up to ${RULES.coinCapPct}% of an order.`],
    ['What happens on a refund?', 'Coins from a refunded order are taken back.'],
  ];
  return (
    <ScreenLayout title={t('How Coins work')} onBack={() => navigation.goBack()}>
      <View style={styles.centre}><Coin s={size.coinXl} /><Text variant="title">Spend. Earn. Unlock.</Text></View>
      <ListItem icon="shop" tone="teal" title="1. Spend" sub="Pay for fuel, groceries, bills and shopping through KAMALO." />
      <ListItem icon="plus" tone="lime" title="2. Earn" sub={`Get KAMALO Coins on every eligible payment. ${RULES.coinsPerRupee} Coins = ₹1.`} />
      <ListItem icon="star" tone="amber" title="3. Unlock" sub={`Reach ${fmt(SILVER)} Coins for your Silver Coin, then go for Gold.`} />
      <ListItem icon="gift" tone="pink" title="4. Redeem" sub={`Use Coins for vouchers or pay up to ${RULES.coinCapPct}% of an order.`} />
      <Card>{qa.map(([q, a], i) => <Pressable key={q} onPress={() => setOpen(open === i ? -1 : i)} accessibilityRole="button"><Text variant="bodyBold">{q}</Text>{open === i ? <Text color="muted">{a}</Text> : null}</Pressable>)}</Card>
      <Button label="Open my Coin ledger" onPress={() => navigation.navigate('Ledger')} />
    </ScreenLayout>
  );
};

export const VouchersScreen = ({navigation}: ScreenProps<'Vouchers'>) => {
  const t = useT();
  const coins = useAppSelector(selectCoins);
  return (
    <ScreenLayout title={t('Gift vouchers')} onBack={() => navigation.goBack()}>
      <Card><Text variant="eyebrow" color="copperHi">YOU CAN REDEEM</Text><Text variant="h2">{fmt(coins)} Coins</Text><Text color="muted">Worth {inr(coinValue(coins))} in vouchers</Text></Card>
      {VOUCHER_BRANDS.length ? <Card>{VOUCHER_BRANDS.map(b => <ListItem key={b} left={<BrandTile id={b} />} title={BRANDS[b].n} sub={`From ${fmt(Math.min(...voucherValues(b)) * RULES.coinsPerRupee)} Coins`} onPress={() => navigation.navigate('VoucherSheet', {brand: b})} />)}</Card> : <EmptyState text="No vouchers right now." />}
    </ScreenLayout>
  );
};

export const VoucherSheet = ({navigation, route}: ScreenProps<'VoucherSheet'>) => {
  const {brand} = route.params;
  const dispatch = useAppDispatch();
  const ledger = useAppSelector(selectLedger);
  const coins = useAppSelector(selectCoins);
  const [value, setValue] = useState(voucherValues(brand)[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!BRANDS[brand] || !value) {return <SheetLayout onClose={() => navigation.goBack()}><EmptyState text="This is not available any more." action="Close" onAction={() => navigation.goBack()} /></SheetLayout>;}
  const cost = value * RULES.coinsPerRupee;
  const plan = planBurn(ledger, cost);
  const go = async () => {
    setBusy(true);
    const res = await dispatch(redeem({brand, value}));
    setBusy(false);
    if (redeem.fulfilled.match(res)) {if (res.payload) {navigation.replace('OrderDetails', {id: res.payload});} else {navigation.replace('Orders');}} else {setError(res.error.message ?? 'Could not redeem');}
  };
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <ListItem left={<BrandTile id={brand} />} title={`${BRANDS[brand].n} voucher`} />
      <View style={styles.chips}>{voucherValues(brand).map(v => <Chip key={v} label={inr(v)} on={v === value} onPress={() => setValue(v)} />)}</View>
      <Text variant="title">{fmt(cost)} Coins</Text>
      {plan ? plan.map(p => <Text key={p.lot.id} variant="small" color="muted">{fmt(p.used)} from {p.lot.src} (expires {fmtDate(p.lot.exp)})</Text>)
        : <Text color="bad">You need {fmt(cost - coins)} more Coins for this voucher.</Text>}
      {error ? <Text color="bad">{error}</Text> : null}
      <Button label={`REDEEM ${fmt(cost)} COINS`} disabled={!plan} loading={busy} onPress={go} />
    </SheetLayout>
  );
};
const styles = StyleSheet.create({
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  centre: {alignItems: 'center', gap: space.md},
  chips: {flexDirection: 'row', gap: space.sm},
});
