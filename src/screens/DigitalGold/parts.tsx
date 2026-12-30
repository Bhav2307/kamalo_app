import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Button, Divider, Text} from '../../components/atoms';
import {Card, ErrorState, Row, Skeleton} from '../../components/molecules';
import {AUGMONT_PAGES, GoldPage} from '../../data/augmont';
import {amountForGrams} from '../../features/digitalGold/math';
import type {GoldHome} from '../../features/digitalGold/types';
import {size, space} from '../../theme';
import {money} from '../../utils/format';
import {useRates} from './useRates';

export const METAL_NAME = {gold: 'Digital Gold', silver: 'Digital Silver'} as const;
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const perGram = (n: number): string => `${money(n)} / g`;

/** On its own, because the countdown draws it once a second. */
export const Prices = ({home}: {/** Adds what the holding is worth. */ home?: GoldHome}) => {
  const {rates, left, error, reload} = useRates();
  if (!rates) {return error ? <ErrorState title="Could not load the price" text={error} onRetry={reload} /> : <Skeleton height={size.hero} />;}
  return (
    <Card>
      <View style={styles.between}><Text variant="h3">Live price</Text><Text variant="small" color="muted">New price in {clock(left)}</Text></View>
      <Text variant="bodyBold" color="copperHi">Digital Gold</Text>
      <Row label="Buy, with GST" value={perGram(rates.gold.buyWithGst)} />
      <Row label="Sell" value={perGram(rates.gold.sell)} />
      <Divider />
      <Text variant="bodyBold" color="soft">Digital Silver</Text>
      <Row label="Buy, with GST" value={perGram(rates.silver.buyWithGst)} />
      <Row label="Sell" value={perGram(rates.silver.sell)} />
      {home && (home.gold > 0 || home.silver > 0) ? (
        <><Divider /><Row label="You could sell all for about" value={money(amountForGrams(home.gold, rates.gold) + amountForGrams(home.silver, rates.silver))} /></>
      ) : null}
    </Card>
  );
};

/** Augmont's data comes unchanged and we have no real sample yet, so whatever plain values it holds are listed. */
export const Invoice = ({fetch}: {fetch: () => Promise<Record<string, unknown> | null>}) => {
  const [lines, setLines] = useState<[string, string][] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await fetch();
      setLines(Object.entries(data ?? {}).filter(([, v]) => (typeof v === 'string' && v !== '') || typeof v === 'number')
        .map(([k, v]) => {const words = k.replace(/_/g, ' ').replace(/([a-z\d])([A-Z])/g, (_, x, y) => `${x} ${y.toLowerCase()}`); return [words.charAt(0).toUpperCase() + words.slice(1), String(v)];}));
    } catch (e) {setError((e as Error).message);}
    setBusy(false);
  };
  if (lines) {return lines.length ? <Card><Text variant="h3">Invoice</Text>{lines.map(([k, v]) => <Row key={k} label={k} value={v} />)}</Card> : <Text color="muted" center>The invoice is not ready yet.</Text>;}
  return <>{error ? <Text color="bad">{error}</Text> : null}<Button variant="ghost" label="Show invoice" icon="receipt" loading={busy} onPress={load} /></>;
};

/** Augmont's rules: this must be on the home, buy and receipt screens. Do not put it next to words about safety, vaults or security. */
export const PoweredBy = () => {
  const nav = useNavigation();
  return (
    <View style={styles.powered}>
      {/* TODO: Augmont's logo goes here before launch. */}
      <Text variant="small" color="muted" center>Powered by: Augmont Gold For All</Text>
      <View style={styles.links}>
        {(Object.keys(AUGMONT_PAGES) as GoldPage[]).map(page => <Button key={page} variant="link" label={AUGMONT_PAGES[page].title} onPress={() => nav.navigate('GoldInfo', {page})} />)}
      </View>
    </View>
  );
};
const styles = StyleSheet.create({
  between: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  powered: {alignItems: 'center', gap: space.xs},
  links: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center'},
});
