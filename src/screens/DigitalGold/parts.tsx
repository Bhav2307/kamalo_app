import React, {memo, useCallback, useState} from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {Button, Divider, Flip, Shine, Text} from '../../components/atoms';
import {Card, ErrorState, Row, Skeleton} from '../../components/molecules';
import {AUGMONT_PAGES, GoldPage} from '../../data/augmont';
import {amountForGrams} from '../../features/digitalGold/math';
import type {Metal} from '../../features/digitalGold/types';
import {radius, size, space} from '../../theme';
import {money} from '../../utils/format';
import {useRates} from './useRates';

export const METAL_NAME = {gold: 'Digital Gold', silver: 'Digital Silver'} as const;
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
export const perGram = (n: number): string => `${money(n)} / g`;

const COIN_IMAGE = {gold: require('../../assets/images/gold_coin.png'), silver: require('../../assets/images/silver_coin.png')};
/** Augmont's picture of a coin. Keep it small: the silver one says "100 gms", which is not true of every coin. */
export const MetalCoin = ({metal, s = size.iconBox}: {metal: Metal; s?: number}) => <Image source={COIN_IMAGE[metal]} fadeDuration={0} style={{width: s, height: s}} />;

/** The only text that changes every second, so it is all that is drawn then. */
export const Countdown = ({till}: {/** `validTill` of the price. */ till: number}) => {
  const [left, setLeft] = useState(() => secondsTo(till));
  useFocusEffect(useCallback(() => {
    const tick = () => setLeft(secondsTo(till));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [till]));
  return <Text variant="small" color="muted">New price in {clock(left)}</Text>;
};
const secondsTo = (till: number) => Math.max(0, Math.ceil((till - Date.now()) / 1000));

const MetalPrice = memo(({metal, buy, sell, turn}: {metal: Metal; buy: number; sell: number; turn: number}) => (
  <>
    <View style={styles.metal}>
      <Flip turn={turn} delay={metal === 'gold' ? 200 : 320}><MetalCoin metal={metal} s={size.coin} /></Flip>
      <Text variant="bodyBold" color={metal === 'gold' ? 'copperHi' : 'soft'}>{METAL_NAME[metal]}</Text>
    </View>
    <Row label="Buy, with GST" value={perGram(buy)} />
    <Row label="Sell" value={perGram(sell)} />
  </>
));

/** Takes the grams as numbers, because each visit loads the account anew. The coins turn when a new price arrives. */
export const Prices = memo(({gold = 0, silver = 0}: {/** Grams held. They add what the holding is worth. */ gold?: number; silver?: number}) => {
  const {rates, error, reload} = useRates();
  if (!rates) {return error ? <ErrorState title="Could not load the price" text={error} onRetry={reload} /> : <Skeleton height={size.hero} />;}
  return (
    <Card style={styles.clip}>
      <Shine turn={rates.validTill} />
      <View style={styles.between}><Text variant="h3">Live price</Text><Countdown till={rates.validTill} /></View>
      <MetalPrice metal="gold" buy={rates.gold.buyWithGst} sell={rates.gold.sell} turn={rates.validTill} />
      <Divider />
      <MetalPrice metal="silver" buy={rates.silver.buyWithGst} sell={rates.silver.sell} turn={rates.validTill} />
      {gold > 0 || silver > 0 ? (
        <><Divider /><Row label="You could sell all for about" value={money(amountForGrams(gold, rates.gold) + amountForGrams(silver, rates.silver))} /></>
      ) : null}
    </Card>
  );
});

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

export const AugmontLogo = () => <Image source={require('../../assets/images/augmont_logo.png')} fadeDuration={0} accessible accessibilityLabel="Augmont Gold For All" resizeMode="contain" style={styles.logo} />;

/** Augmont's rules: this must be on the home, buy and receipt screens. Do not put it next to words about safety, vaults or security. */
export const PoweredBy = memo(() => {
  const nav = useNavigation();
  return (
    <View style={styles.powered}>
      <Text variant="small" color="muted" center>Powered by:</Text>
      <AugmontLogo />
      <View style={styles.links}>
        {(Object.keys(AUGMONT_PAGES) as GoldPage[]).map(page => <Button key={page} variant="link" label={AUGMONT_PAGES[page].title} onPress={() => nav.navigate('GoldInfo', {page})} />)}
      </View>
    </View>
  );
});
const styles = StyleSheet.create({
  between: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  clip: {overflow: 'hidden'},
  metal: {flexDirection: 'row', alignItems: 'center', gap: space.sm},
  /** The picture is 720 × 151. Augmont wants every word in it to be readable. */
  logo: {width: 200, height: 42, borderRadius: radius.xs},
  powered: {alignItems: 'center', gap: space.xs},
  links: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center'},
});
