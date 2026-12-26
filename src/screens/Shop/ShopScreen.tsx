import React from 'react';
import {useNavigation} from '@react-navigation/native';
import {Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ListItem, SearchBar, Section, Segmented} from '../../components/molecules';
import {BoosterCarousel, OfferList} from '../../components/organisms/OfferList';
import {BOOSTERS, BRANDS, MERCHANTS, OFFERS, SHOP_CATEGORIES, SYNONYMS} from '../../data/catalog';
import {homeActions} from '../../features/home/slice';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import {Offer} from '../../types/models';
import {inr, fmt} from '../../utils/format';
import {TabShell} from '../shared/TabShell';

export const ShopScreen = () => {
  const nav = useNavigation();
  const t = useT();
  const dispatch = useAppDispatch();
  const {shopMode, shopCat, shopQuery} = useAppSelector(s => s.home);
  const q = shopQuery.trim().toLowerCase();
  const term = SYNONYMS[q] ?? q;
  const list = OFFERS.filter(o => {
    const b = BRANDS[o.id];
    if (q) {return b.n.toLowerCase().includes(term) || b.c.toLowerCase().includes(term);}
    return shopCat === 'Hot' || b.c === shopCat;
  });
  const top = (score: (o: Offer) => number) => [...list].sort((a, b) => score(b) - score(a))[0];
  const best: [string, Offer][] = list.length > 1 ? [
    ['Best saving', top(o => o.save / o.spend)], ['Best Coins', top(o => o.coins / o.spend)], ['Best overall', top(o => (o.save + o.coins / 100) / o.spend)],
  ] : [];
  return (
    <TabShell>
      <Text variant="h2">{t('Shop & KAMALO')}</Text>
      <Text color="muted">Shop online or offline. Save more. Earn KAMALO Coins.</Text>
      <SearchBar placeholder="Search brands or categories" value={shopQuery} onChangeText={v => {dispatch(homeActions.setShopQuery(v));}} />
      <Segmented options={['ONLINE', 'OFFLINE']} value={shopMode.toUpperCase()} onChange={v => dispatch(homeActions.setShopMode(v === 'ONLINE' ? 'online' : 'offline'))} />
      {shopMode === 'offline' ? (
        <Section title={t('Nearby merchants')}>
          <Text color="muted">Pay at the counter and earn Coins</Text>
          <Card>{MERCHANTS.map(m => <ListItem key={m.n} icon="store" tone="lime" title={m.n} sub={`${m.c} · ${m.d} · Save ${inr(m.save)} · ${fmt(m.coins)} Coins`} onPress={() => nav.navigate('MerchantSheet', {name: m.n})} />)}</Card>
        </Section>
      ) : (
        <>
          <ChipRow options={SHOP_CATEGORIES} value={shopCat} onChange={v => dispatch(homeActions.setShopCat(v))} />
          {best.length ? (
            <Section title={t('Your best options')}>
              <Card>{best.map(([label, o]) => <ListItem key={label} icon="star" tone="amber" title={label} sub={`${BRANDS[o.id].n} · save ${inr(o.save)} · ${fmt(o.coins)} Coins`} onPress={() => nav.navigate('OfferSheet', {id: o.id})} />)}</Card>
            </Section>
          ) : null}
          <Section title="Offers">
            {list.length ? <OfferList offers={list} onPress={o => nav.navigate('OfferSheet', {id: o.id})} />
              : <EmptyState text="No offers match yet. Try fuel, grocery, movie or shopping." />}
          </Section>
          <Section title={t('Booster offers')}><BoosterCarousel items={BOOSTERS} onPress={b => nav.navigate('OfferSheet', {id: b.id, booster: true})} /></Section>
        </>
      )}
    </TabShell>
  );
};
