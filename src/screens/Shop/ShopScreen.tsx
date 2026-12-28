import React from 'react';
import {useNavigation} from '@react-navigation/native';
import {Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, ListItem, SearchBar, Section, Segmented, Skeleton} from '../../components/molecules';
import {BoosterCarousel, OfferList} from '../../components/organisms/OfferList';
import {BOOSTERS, BRANDS, MERCHANTS, OFFERS, SHOP_CATEGORIES, SYNONYMS} from '../../data/catalog';
import {homeActions} from '../../features/home/slice';
import {loadHome} from '../../features/home/thunks';
import {syncFromServer} from '../../features/sync/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import {Offer} from '../../types/models';
import {inr, fmt} from '../../utils/format';
import {TabShell} from '../shared/TabShell';

export const ShopScreen = () => {
  const nav = useNavigation();
  const t = useT();
  const dispatch = useAppDispatch();
  const {shopMode, shopCat: pickedCat, shopQuery, status} = useAppSelector(s => s.home);
  // The stored pick may not exist in the server's list, so fall back to the list's first entry.
  const shopCat = SHOP_CATEGORIES.includes(pickedCat) ? pickedCat : SHOP_CATEGORIES[0];
  const all = shopCat === SHOP_CATEGORIES[0];
  const refresh = () => {dispatch(loadHome()); dispatch(syncFromServer());};
  const q = shopQuery.trim().toLowerCase();
  const term = SYNONYMS[q] ?? q;
  const list = OFFERS.filter(o => {
    const b = BRANDS[o.id];
    if (q) {return b.n.toLowerCase().includes(term) || b.c.toLowerCase().includes(term);}
    return all || b.c === shopCat;
  });
  const top = (score: (o: Offer) => number) => [...list].sort((a, b) => score(b) - score(a))[0];
  const best: [string, Offer][] = list.length > 1 ? [
    ['Best saving', top(o => o.save / o.spend)], ['Best Coins', top(o => o.coins / o.spend)], ['Best overall', top(o => (o.save + o.coins / 100) / o.spend)],
  ] : [];
  if (status === 'error' && !OFFERS.length) {
    return <TabShell onRefresh={refresh}><ErrorState title="Couldn't load offers" text="Check your connection and try again." onRetry={() => dispatch(loadHome())} /></TabShell>;
  }
  return (
    <TabShell onRefresh={refresh}>
      <Text variant="h2">{t('Shop & KAMALO')}</Text>
      <Text color="muted">Shop online or offline. Save more. Earn KAMALO Coins.</Text>
      <SearchBar placeholder="Search brands or categories" value={shopQuery} onChangeText={v => {dispatch(homeActions.setShopQuery(v));}} />
      <Segmented options={['ONLINE', 'OFFLINE']} value={shopMode.toUpperCase()} onChange={v => dispatch(homeActions.setShopMode(v === 'ONLINE' ? 'online' : 'offline'))} />
      {shopMode === 'offline' ? (
        <Section title={t('Nearby merchants')}>
          <Text color="muted">Pay at the counter and earn Coins</Text>
          {status === 'loading' && !MERCHANTS.length ? <Skeleton height={120} /> : !MERCHANTS.length ? <EmptyState text="No merchants near you yet." /> : null}
          {MERCHANTS.length ? <Card>{MERCHANTS.map(m => <ListItem key={m.n} icon="store" tone="lime" title={m.n} sub={`${m.c} · ${m.d} · Save ${inr(m.save)} · ${fmt(m.coins)} Coins`} onPress={() => nav.navigate('MerchantSheet', {name: m.n})} />)}</Card> : null}
        </Section>
      ) : (
        <>
          {status === 'loading' && !OFFERS.length ? <Skeleton height={160} /> : null}
          <ChipRow options={SHOP_CATEGORIES} value={shopCat} onChange={v => dispatch(homeActions.setShopCat(v))} />
          {best.length ? (
            <Section title={t('Your best options')}>
              <Card>{best.map(([label, o]) => <ListItem key={label} icon="star" tone="amber" title={label} sub={`${BRANDS[o.id].n} · save ${inr(o.save)} · ${fmt(o.coins)} Coins`} onPress={() => nav.navigate('OfferSheet', {id: o.id})} />)}</Card>
            </Section>
          ) : null}
          <Section title="Offers">
            {list.length ? <OfferList offers={list} onPress={o => nav.navigate('OfferSheet', {id: o.id})} />
              : <EmptyState text={`No offers match yet. Try ${SHOP_CATEGORIES.slice(1, 5).join(', ').toLowerCase()}.`} />}
          </Section>
          {BOOSTERS.length ? <Section title={t('Booster offers')}><BoosterCarousel items={BOOSTERS} onPress={b => nav.navigate('OfferSheet', {id: b.id, booster: true})} /></Section> : null}
        </>
      )}
    </TabShell>
  );
};
