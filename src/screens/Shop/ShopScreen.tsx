import React, {memo, useCallback, useDeferredValue, useMemo, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Button, CoinFlip, Reveal, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, ListItem, SearchBar, Section, Segmented, Skeleton} from '../../components/molecules';
import {BoosterCarousel, OfferRow} from '../../components/organisms/OfferList';
import {BOOSTERS, BRANDS, MERCHANTS, OFFERS, SHOP_CATEGORIES, SYNONYMS} from '../../data/catalog';
import {homeActions} from '../../features/home/slice';
import {loadHome} from '../../features/home/thunks';
import {syncFromServer} from '../../features/sync/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import {size, space} from '../../theme';
import {Booster, Offer} from '../../types/models';
import {inr, fmt} from '../../utils/format';
import {TabShell} from '../shared/TabShell';

/**
 * Every section below is a memo component that reads only the state it shows, as on Home. So typing in the search box
 * renders the box and the results, and not the whole screen.
 *
 * All movement runs on the UI thread and ends by itself. `Reveal` needs its blocks to be direct children of the page, so
 * the sections return fragments and the offers are blocks of their own.
 */

/** The catalog is filled in place. This value changes when it has new content. */
const useCatalogAt = () => useAppSelector(s => s.home.catalogAt);
/** The stored pick may not exist in the server's list, so fall back to the list's first entry. */
const validCat = (picked: string) => (SHOP_CATEGORIES.includes(picked) ? picked : SHOP_CATEGORIES[0]);

/** The coin turns when the shop opens and when new offers arrive. */
const Title = memo(() => {
  const t = useT();
  const catalogAt = useCatalogAt();
  return (
    <Reveal>
      <View style={styles.title}><CoinFlip s={size.coin} turn={catalogAt} /><Text variant="h2" style={styles.grow}>{t('Shop & KAMALO')}</Text></View>
      <Text color="muted">Shop online or offline. Save more. Earn KAMALO Coins.</Text>
    </Reveal>
  );
});

const Search = memo(() => {
  const dispatch = useAppDispatch();
  const query = useAppSelector(s => s.home.shopQuery);
  return <Reveal><SearchBar placeholder="Search brands or categories" value={query} onChangeText={v => {dispatch(homeActions.setShopQuery(v));}} /></Reveal>;
});

const Mode = memo(() => {
  const dispatch = useAppDispatch();
  const mode = useAppSelector(s => s.home.shopMode);
  return <Reveal><Segmented slide options={['ONLINE', 'OFFLINE']} value={mode.toUpperCase()} onChange={v => dispatch(homeActions.setShopMode(v === 'ONLINE' ? 'online' : 'offline'))} /></Reveal>;
});

const Merchants = memo(() => {
  const nav = useNavigation();
  const t = useT();
  useCatalogAt();
  const loading = useAppSelector(s => s.home.status === 'loading' && !MERCHANTS.length);
  return (
    <Reveal delay={0}><Section title={t('Nearby merchants')}>
      <Text color="muted">Pay at the counter and earn Coins</Text>
      {loading ? <Skeleton height={120} /> : !MERCHANTS.length ? <EmptyState text="No merchants near you yet." /> : null}
      {MERCHANTS.length ? <Card>{MERCHANTS.map(m => <ListItem key={m.n} icon="store" tone="lime" title={m.n} sub={`${m.c} · ${m.d} · Save ${inr(m.save)} · ${fmt(m.coins)} Coins`} onPress={() => nav.navigate('MerchantSheet', {name: m.n})} />)}</Card> : null}
      <Button variant="ghost" label="Find KAMALO shops" icon="store" onPress={() => nav.navigate('Vendors')} />
    </Section></Reveal>
  );
});

const Categories = memo(() => {
  const dispatch = useAppDispatch();
  useCatalogAt();
  const cat = validCat(useAppSelector(s => s.home.shopCat));
  const pick = useCallback((v: string) => {dispatch(homeActions.setShopCat(v));}, [dispatch]);
  const loading = useAppSelector(s => s.home.status === 'loading' && !OFFERS.length);
  return (
    <>
      {loading ? <Skeleton height={160} /> : null}
      <Reveal delay={60}><ChipRow live options={SHOP_CATEGORIES} value={cat} onChange={pick} /></Reveal>
    </>
  );
});

const best = (list: Offer[]): [string, Offer][] => {
  if (list.length < 2) {return [];}
  const top = (score: (o: Offer) => number) => list.reduce((a, b) => (score(b) > score(a) ? b : a));
  return [['Best saving', top(o => o.save / o.spend)], ['Best Coins', top(o => o.coins / o.spend)], ['Best overall', top(o => (o.save + o.coins / 100) / o.spend)]];
};

/** Offers with an entrance, and drawn first. Later ones are plain views, so a long list costs nothing extra to scroll. */
const LEAD = 8;
const OfferBlock = memo(({offer, order, onPress}: {offer: Offer; order: number; onPress: (o: Offer) => void}) => {
  // Decided once, so an offer that moves in the list keeps its view.
  const [first] = useState(order < LEAD ? order : null);
  const row = <OfferRow offer={offer} onPress={onPress} />;
  return first === null ? <View style={styles.offer}>{row}</View> : <Reveal delay={80 + first * 40} style={styles.offer}>{row}</Reveal>;
});

const Results = memo(() => {
  const nav = useNavigation();
  const t = useT();
  const catalogAt = useCatalogAt();
  // The box and the chips answer at once, and their animation starts. The results follow when there is time.
  const cat = validCat(useDeferredValue(useAppSelector(s => s.home.shopCat)));
  const q = useDeferredValue(useAppSelector(s => s.home.shopQuery.trim().toLowerCase()));
  const list = useMemo(() => {
    const term = SYNONYMS[q] ?? q;
    const all = cat === SHOP_CATEGORIES[0];
    return OFFERS.filter(o => {
      const b = BRANDS[o.id];
      if (q) {return b.n.toLowerCase().includes(term) || b.c.toLowerCase().includes(term);}
      return all || b.c === cat;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogAt, cat, q]);
  const options = useMemo(() => best(list), [list]);
  const all = useDeferredValue(true, false);
  const open = useCallback((o: Offer) => nav.navigate('OfferSheet', {id: o.id}), [nav]);
  return (
    <>
      {options.length ? (
        <Reveal delay={100}><Section title={t('Your best options')}>
          <Card>{options.map(([label, o]) => <ListItem key={label} icon="star" tone="amber" title={label} sub={`${BRANDS[o.id].n} · save ${inr(o.save)} · ${fmt(o.coins)} Coins`} onPress={() => open(o)} />)}</Card>
        </Section></Reveal>
      ) : null}
      <Section title="Offers">{null}</Section>
      {list.length ? (all ? list : list.slice(0, LEAD)).map((o, i) => <OfferBlock key={o.id} offer={o} order={Math.min(i, LEAD)} onPress={open} />)
        : <Reveal delay={0}><EmptyState text={`No offers match yet. Try ${SHOP_CATEGORIES.slice(1, 5).join(', ').toLowerCase()}.`} /></Reveal>}
    </>
  );
});

const Boosters = memo(() => {
  const nav = useNavigation();
  const t = useT();
  useCatalogAt();
  const open = (b: Booster) => nav.navigate('OfferSheet', {id: b.id, booster: true});
  return BOOSTERS.length ? <Reveal><Section title={t('Booster offers')}><BoosterCarousel items={BOOSTERS} onPress={open} /></Section></Reveal> : null;
});

const Content = memo(() => {
  // The switch slides first. Building the other list does not hold it up.
  const offline = useDeferredValue(useAppSelector(s => s.home.shopMode === 'offline'));
  return offline ? <Merchants /> : <><Categories /><Results /><Boosters /></>;
});

export const ShopScreen = () => {
  const dispatch = useAppDispatch();
  const failed = useAppSelector(s => s.home.status === 'error' && !OFFERS.length);
  const refresh = useCallback(() => {dispatch(loadHome()); dispatch(syncFromServer());}, [dispatch]);
  if (failed) {
    return <TabShell onRefresh={refresh}><ErrorState title="Couldn't load offers" text="Check your connection and try again." onRetry={() => dispatch(loadHome())} /></TabShell>;
  }
  return (
    <TabShell motion onRefresh={refresh}>
      <Title />
      <Search />
      <Mode />
      <Content />
    </TabShell>
  );
};
const styles = StyleSheet.create({
  title: {flexDirection: 'row', alignItems: 'center', gap: space.sm},
  grow: {flex: 1},
  // The page puts space.lg between its blocks. Offers sit closer together.
  offer: {marginTop: space.sm + space.xxs - space.lg},
});
