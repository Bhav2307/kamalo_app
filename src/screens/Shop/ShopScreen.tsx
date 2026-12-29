import React, {memo, useCallback, useDeferredValue, useMemo} from 'react';
import {useNavigation} from '@react-navigation/native';
import {Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, ListItem, SearchBar, Section, Segmented, Skeleton} from '../../components/molecules';
import {BoosterCarousel, OfferList} from '../../components/organisms/OfferList';
import {BOOSTERS, BRANDS, MERCHANTS, OFFERS, SHOP_CATEGORIES, SYNONYMS} from '../../data/catalog';
import {homeActions} from '../../features/home/slice';
import {loadHome} from '../../features/home/thunks';
import {syncFromServer} from '../../features/sync/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import {Booster, Offer} from '../../types/models';
import {inr, fmt} from '../../utils/format';
import {TabShell} from '../shared/TabShell';

/**
 * Every section below is a memo component that reads only the state it shows, as on Home. So typing in the search box
 * renders the box and the results, and not the whole screen.
 */

/** The catalog is filled in place. This value changes when it has new content. */
const useCatalogAt = () => useAppSelector(s => s.home.catalogAt);
/** The stored pick may not exist in the server's list, so fall back to the list's first entry. */
const useShopCat = () => {
  const picked = useAppSelector(s => s.home.shopCat);
  return SHOP_CATEGORIES.includes(picked) ? picked : SHOP_CATEGORIES[0];
};

const Search = memo(() => {
  const dispatch = useAppDispatch();
  const query = useAppSelector(s => s.home.shopQuery);
  return <SearchBar placeholder="Search brands or categories" value={query} onChangeText={v => {dispatch(homeActions.setShopQuery(v));}} />;
});

const Mode = memo(() => {
  const dispatch = useAppDispatch();
  const mode = useAppSelector(s => s.home.shopMode);
  return <Segmented options={['ONLINE', 'OFFLINE']} value={mode.toUpperCase()} onChange={v => dispatch(homeActions.setShopMode(v === 'ONLINE' ? 'online' : 'offline'))} />;
});

const Merchants = memo(() => {
  const nav = useNavigation();
  const t = useT();
  useCatalogAt();
  const loading = useAppSelector(s => s.home.status === 'loading' && !MERCHANTS.length);
  return (
    <Section title={t('Nearby merchants')}>
      <Text color="muted">Pay at the counter and earn Coins</Text>
      {loading ? <Skeleton height={120} /> : !MERCHANTS.length ? <EmptyState text="No merchants near you yet." /> : null}
      {MERCHANTS.length ? <Card>{MERCHANTS.map(m => <ListItem key={m.n} icon="store" tone="lime" title={m.n} sub={`${m.c} · ${m.d} · Save ${inr(m.save)} · ${fmt(m.coins)} Coins`} onPress={() => nav.navigate('MerchantSheet', {name: m.n})} />)}</Card> : null}
    </Section>
  );
});

const Categories = memo(() => {
  const dispatch = useAppDispatch();
  useCatalogAt();
  const cat = useShopCat();
  const loading = useAppSelector(s => s.home.status === 'loading' && !OFFERS.length);
  return (
    <>
      {loading ? <Skeleton height={160} /> : null}
      <ChipRow options={SHOP_CATEGORIES} value={cat} onChange={v => dispatch(homeActions.setShopCat(v))} />
    </>
  );
});

const best = (list: Offer[]): [string, Offer][] => {
  if (list.length < 2) {return [];}
  const top = (score: (o: Offer) => number) => list.reduce((a, b) => (score(b) > score(a) ? b : a));
  return [['Best saving', top(o => o.save / o.spend)], ['Best Coins', top(o => o.coins / o.spend)], ['Best overall', top(o => (o.save + o.coins / 100) / o.spend)]];
};

const Results = memo(() => {
  const nav = useNavigation();
  const t = useT();
  const catalogAt = useCatalogAt();
  const cat = useShopCat();
  // The box shows each letter at once. The results follow when there is time.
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
  const open = useCallback((o: Offer) => nav.navigate('OfferSheet', {id: o.id}), [nav]);
  return (
    <>
      {options.length ? (
        <Section title={t('Your best options')}>
          <Card>{options.map(([label, o]) => <ListItem key={label} icon="star" tone="amber" title={label} sub={`${BRANDS[o.id].n} · save ${inr(o.save)} · ${fmt(o.coins)} Coins`} onPress={() => open(o)} />)}</Card>
        </Section>
      ) : null}
      <Section title="Offers">
        {list.length ? <OfferList offers={list} onPress={open} />
          : <EmptyState text={`No offers match yet. Try ${SHOP_CATEGORIES.slice(1, 5).join(', ').toLowerCase()}.`} />}
      </Section>
    </>
  );
});

const Boosters = memo(() => {
  const nav = useNavigation();
  const t = useT();
  useCatalogAt();
  const open = (b: Booster) => nav.navigate('OfferSheet', {id: b.id, booster: true});
  return BOOSTERS.length ? <Section title={t('Booster offers')}><BoosterCarousel items={BOOSTERS} onPress={open} /></Section> : null;
});

const Content = memo(() => {
  const offline = useAppSelector(s => s.home.shopMode === 'offline');
  return offline ? <Merchants /> : <><Categories /><Results /><Boosters /></>;
});

export const ShopScreen = () => {
  const t = useT();
  const dispatch = useAppDispatch();
  const failed = useAppSelector(s => s.home.status === 'error' && !OFFERS.length);
  const refresh = useCallback(() => {dispatch(loadHome()); dispatch(syncFromServer());}, [dispatch]);
  if (failed) {
    return <TabShell onRefresh={refresh}><ErrorState title="Couldn't load offers" text="Check your connection and try again." onRetry={() => dispatch(loadHome())} /></TabShell>;
  }
  return (
    <TabShell onRefresh={refresh}>
      <Text variant="h2">{t('Shop & KAMALO')}</Text>
      <Text color="muted">Shop online or offline. Save more. Earn KAMALO Coins.</Text>
      <Search />
      <Mode />
      <Content />
    </TabShell>
  );
};
