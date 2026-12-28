// @ts-nocheck
import React, {useEffect, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {Badge, BrandTile, Button, Coin, Gradient, IconBox, IconName, ProgressBar, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, ListItem, SearchBar, Section, Skeleton} from '../../components/molecules';
import {BoosterCarousel, OfferList, ProductList} from '../../components/organisms/OfferList';
import {APP_SETTINGS, BOOSTERS, BRANDS, HERO, HOME_CONTENT, LOANS, MART_CATEGORIES, MERCHANTS, OFFERS, PRODUCTS, SYNONYMS} from '../../data/catalog';
import {homeActions} from '../../features/home/slice';
import {loadHome} from '../../features/home/thunks';
import {syncFromServer} from '../../features/sync/thunks';
import {selectCoins, selectExpiry} from '../../features/rewards/selectors';
import {env} from '../../services/env';
import {rewardsActions} from '../../features/rewards/slice';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import {colors, radius, size, space, Tone} from '../../theme';
import {coinValue, fmt, inr} from '../../utils/format';
import {GOLD, hasSilver, SILVER, silverPct, toSilver} from '../../utils/rules';
import {TabShell} from '../shared/TabShell';

const ORDER: Record<string, string[]> = {
  new: ['welcome', 'hot', 'search', 'boosters', 'money', 'biz', 'work', 'auto', 'mart', 'hunt', 'streak', 'gold', 'final'],
  active: ['hot', 'search', 'recent', 'boosters', 'close', 'money', 'biz', 'work', 'auto', 'mart', 'hunt', 'streak', 'gold', 'expiry', 'final'],
  near: ['close', 'boosters', 'hot', 'search', 'recent', 'auto', 'money', 'biz', 'work', 'mart', 'hunt', 'streak', 'gold', 'final'],
  silver: ['gold', 'boosters', 'auto', 'hot', 'search', 'recent', 'money', 'biz', 'work', 'mart', 'hunt', 'streak', 'final'],
  expiring: ['expiry', 'boosters', 'hot', 'search', 'recent', 'close', 'money', 'biz', 'work', 'auto', 'mart', 'hunt', 'streak', 'gold', 'final'],
};

export const HomeScreen = () => {
  const nav = useNavigation();
  const t = useT();
  const dispatch = useAppDispatch();
  const home = useAppSelector(s => s.home);
  const rewards = useAppSelector(s => s.rewards);
  const shop = useAppSelector(s => s.business.shop);
  const coins = useAppSelector(selectCoins);
  const expiry = useAppSelector(selectExpiry);
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    if (HERO.length < 2) {return;}
    const timer = setTimeout(() => setSlide((slide + 1) % HERO.length), 4200);
    return () => clearTimeout(timer);
  }, [slide]);
  const offer = (id: string, booster?: boolean) => nav.navigate('OfferSheet', {id, booster});
  const tab = (screen: 'Shop' | 'Auto' | 'Fincado') => nav.navigate('Tabs', {screen});

  const heroAction: Record<string, () => void> = {
    fuel: () => offer('hp'), diwali: () => tab('Shop'), grocery: () => offer('blk', true), travel: () => offer('htl', true),
    bills: () => nav.navigate('Bills'), silver: () => tab('Fincado'),
  };
  /** A server-set target such as offer:hp, booster:blk, tab:Shop or screen:Bills. Anything unknown falls back to the app's own. */
  const runHero = (h: (typeof HERO)[number]) => {
    const [kind, arg] = (h.a ?? '').split(':');
    if (kind === 'offer' && arg && BRANDS[arg]) {return offer(arg);}
    if (kind === 'booster' && arg && BRANDS[arg]) {return offer(arg, true);}
    if (kind === 'tab' && (arg === 'Shop' || arg === 'Auto' || arg === 'Fincado')) {return tab(arg);}
    if (kind === 'screen' && (arg === 'Bills' || arg === 'Wallet' || arg === 'Vouchers' || arg === 'Card' || arg === 'Money' || arg === 'Ledger' || arg === 'Orders')) {return nav.navigate(arg);}
    return (heroAction[h.k] ?? (() => tab('Shop')))();
  };
  const refresh = () => {dispatch(loadHome()); dispatch(syncFromServer());};
  const recent = rewards.recent.filter(id => BRANDS[id] && OFFERS.some(o => o.id === id));
  const goldTarget = rewards.journey?.goldTarget;
  const quick: [string, IconName, Tone, () => void][] = [
    ['Pay bills', 'receipt', 'lime', () => nav.navigate('Bills')], ['Recharge', 'phone', 'sky', () => nav.navigate('BillPay', {category: 'Mobile'})],
    ['Wallet', 'wallet', 'violet', () => nav.navigate('Wallet')], ['Vouchers', 'gift', 'pink', () => nav.navigate('Vouchers')],
    ['Card', 'card', 'rose', () => nav.navigate('Card')], ['Loans', 'money', 'amber', () => nav.navigate('Money')],
    ['Coin ledger', 'clock', 'teal', () => nav.navigate('Ledger')], ['My Orders', 'box', 'copper', () => nav.navigate('Orders')],
  ];
  const q = home.search.trim().toLowerCase();
  const term = SYNONYMS[q] ?? q;
  const found = q ? OFFERS.filter(o => BRANDS[o.id].n.toLowerCase().includes(term) || BRANDS[o.id].c.toLowerCase().includes(term)) : [];
  const results = found.length === 1 && found[0].gc
    ? [1, 2, 5].map(k => ({...found[0], spend: found[0].spend * k, save: found[0].save * k, coins: found[0].coins * k}))
    : found;
  const deals = home.mart === 'Deals' ? PRODUCTS.filter(p => (p.m - p.p) / p.m >= 0.25) : PRODUCTS.filter(p => p.cat === home.mart);
  const loading = home.status === 'loading';

  const sections: Record<string, React.ReactNode> = {
    welcome: (
      <Section title="Welcome to KAMALO">
        <Card><Text>Your first {inr(APP_SETTINGS.welcomeOffer.denomination)} {BRANDS[APP_SETTINGS.welcomeOffer.offerId]?.n ?? ''} gift card saves {inr(APP_SETTINGS.welcomeOffer.save)} and earns {fmt(APP_SETTINGS.welcomeOffer.coins)} Coins.</Text>
          <Button label="START MY FIRST KAMALO" onPress={() => nav.navigate('OfferSheet', {id: APP_SETTINGS.welcomeOffer.offerId, first: true})} /></Card>
        <OfferList offers={OFFERS.filter(o => o.gc).slice(0, 3)} onPress={o => offer(o.id)} />
      </Section>
    ),
    hot: (
      <Section title={t('KAMALO Hottest Offers')} action={t('See all')} onAction={() => tab('Shop')}>
        {loading ? <><Skeleton /><Skeleton /><Skeleton /></> : home.status === 'error' ? <Text color="muted">Offers are not available right now.</Text>
          : <OfferList offers={OFFERS.slice(0, 8)} onPress={o => offer(o.id)} />}
      </Section>
    ),
    search: (
      <Section>
        <SearchBar placeholder={t('What are you looking for?')} value={home.search} onChangeText={v => {dispatch(homeActions.setSearch(v));}} />
        {q ? (results.length
          ? <View style={styles.gap}>{results.map(o => <OfferList key={`${o.id}${o.spend}`} offers={[o]} onPress={() => offer(o.id)} />)}</View>
          : <EmptyState text={`No offers for "${home.search}" today.`} />) : null}
      </Section>
    ),
    recent: recent.length ? (
      <Section title={t('Recently Used')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
          {recent.map(id => (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={BRANDS[id].n} onPress={() => offer(id)} style={styles.recent}>
              <BrandTile id={id} s={size.coinLg} /><Text variant="tiny" color="muted">{BRANDS[id].n}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </Section>
    ) : null,
    boosters: home.status === 'ready' && BOOSTERS.length ? <Section title={t('Booster Offers')}><BoosterCarousel items={BOOSTERS} onPress={b => offer(b.id, true)} /></Section> : null,
    close: !hasSilver(coins) ? (
      <Section title={t('Want Silver faster?')}>
        <Card>
          <Text variant="title">Only {fmt(toSilver(coins))} Coins to go</Text>
          {[...OFFERS].sort((a, b) => b.coins - a.coins).slice(0, 3).map(o => <ListItem key={o.id} left={<BrandTile id={o.id} />} title={`Use ${BRANDS[o.id].n}`} sub={`+${fmt(o.coins)} Coins`} onPress={() => offer(o.id)} />)}
          <Button label="Reach Silver Faster" onPress={() => tab('Fincado')} />
        </Card>
      </Section>
    ) : null,
    money: (
      <Section title={t('Want Money?')}>
        <Card>
          {LOANS.slice(0, 3).map(l => <ListItem key={l.key} icon="money" tone="good" title={l.name} sub={l.hint} onPress={() => nav.navigate('Loan', {key: l.key})} />)}
          <ListItem icon="star" tone="amber" title="Raise Funds" onPress={() => nav.navigate('RaiseFunds')} />
          <Button variant="ghost" label="Explore Money Options" onPress={() => nav.navigate('Money')} />
        </Card>
      </Section>
    ),
    biz: (
      <Section title={t('Become a KAMALOPRENEUR')}>
        <Card><Text color="muted">Open your own small shop and earn with KAMALO.</Text>
          <Button label={shop ? 'OPEN MY BUSINESS' : 'START MY BUSINESS'} onPress={() => nav.navigate('Business')} /></Card>
      </Section>
    ),
    work: (
      <Section title={t('Make your money work harder')}>
        <Card>
          <ListItem icon="wallet" tone="violet" title="KAMALO PPI Wallet" sub="Spend → Save → Earn Coins" onPress={() => nav.navigate('Wallet')} />
          <ListItem icon="card" tone="rose" title="KAMALO Prepaid Card" sub="Everyday payments + rewards" onPress={() => nav.navigate('Card')} />
          <ListItem icon="users" tone="teal" title="Refer & Earn" sub="Bring people to KAMALO" onPress={() => nav.navigate('ReferSheet')} />
          <ListItem icon="auto" tone="sky" title="Auto KAMALO" sub="Automate recurring payments" onPress={() => tab('Auto')} />
        </Card>
      </Section>
    ),
    auto: (
      <Gradient name="teal" decorated style={styles.banner}>
        <Text variant="h3" color="white">Set it once. Earn monthly.</Text>
        <Text color="white">Automate bills and earn every month.</Text>
        <Button label="ACTIVATE AUTO KAMALO" onPress={() => tab('Auto')} />
      </Gradient>
    ),
    mart: (
      <Section title="KAMALO Mart">
        <ChipRow options={MART_CATEGORIES} value={home.mart} onChange={v => dispatch(homeActions.setMart(v))} />
        {home.mart === 'Local'
          ? <Card>{MERCHANTS.map(m => <ListItem key={m.n} icon="store" tone="lime" title={m.n} sub={`${m.c} · ${m.d}`} onPress={() => nav.navigate('MerchantSheet', {name: m.n})} />)}</Card>
          : !deals.length ? <EmptyState text="Nothing here yet." /> : <ProductList products={deals} onPress={p => nav.navigate('ProductSheet', {name: p.n})} />}
      </Section>
    ),
    hunt: !HOME_CONTENT.hunt.steps.length ? null : (
      <Section title={t('KAMALO Treasure Hunt')}>
        <Card>
          <Text color="muted">{rewards.mission.filter(Boolean).length}/{HOME_CONTENT.hunt.steps.length} done · complete all for {fmt(HOME_CONTENT.hunt.reward)} Coins</Text>
          {HOME_CONTENT.hunt.steps.map((h, i) => <ListItem key={h} icon={rewards.mission[i] ? 'check' : 'target'} tone={rewards.mission[i] ? 'good' : 'muted'} title={h} onPress={() => {if (env.useMock) {dispatch(rewardsActions.tickMission(i));}}} />)}
        </Card>
      </Section>
    ),
    streak: <Section title={t('Keep your KAMALO Streak')}><Card><Text variant="h2" color="amber">{rewards.streak} weeks</Text></Card></Section>,
    gold: (
      <Section title={t('Your Gold Journey')}>
        <Card>
          {hasSilver(coins) ? (
            <><Text variant="title">{inr(rewards.goldEarn)} / {inr(GOLD)}</Text><ProgressBar pct={(rewards.goldEarn / GOLD) * 100} tone="amber" />
              <Text color="muted">{rewards.community}{goldTarget ? `/${goldTarget}` : ''} Silver Achievers</Text><Button label="BUILD MY COMMUNITY" onPress={() => nav.navigate('ReferSheet')} /></>
          ) : <Text color="muted">Locked. Reach Silver first.</Text>}
        </Card>
      </Section>
    ),
    expiry: expiry.soonCoins ? (
      <Card style={styles.warn}>
        <Text variant="title" color="amber">{fmt(expiry.soonCoins)} Coins expire in {expiry.soonDays} days</Text>
        <Button label="REDEEM COINS" onPress={() => nav.navigate('RedeemSheet')} />
      </Card>
    ) : null,
    final: <Button label={t('CONTINUE MY KAMALO JOURNEY')} onPress={() => tab('Fincado')} />,
  };

  const h = HERO[slide % HERO.length] as (typeof HERO)[number] | undefined;
  return (
    <TabShell onRefresh={refresh}>
      {loading ? <Skeleton height={size.hero} /> : home.status === 'error' ? (
        <ErrorState title="Couldn't load offers" text="Check your connection and try again." onRetry={() => dispatch(loadHome())} />
      ) : !h ? null : (
        <View style={styles.gap}>
          <Gradient name={h.g} decorated style={styles.hero}>
            <View style={styles.between}><Text variant="tiny" color="white">{h.eb.toUpperCase()}</Text>{h.tag ? <Badge label={h.tag} tone="copper" /> : null}</View>
            <Text variant="h2" color="white">{h.h}</Text>
            <Text color="white">{h.p}</Text>
            <Button small label={`${h.cta} →`} onPress={() => runHero(h)} style={styles.start} />
          </Gradient>
          <View style={styles.dots}>{HERO.map((x, i) => <Pressable key={x.k} accessibilityLabel={`Banner ${i + 1}`} onPress={() => setSlide(i)} style={[styles.dot, i === slide % HERO.length && styles.dotOn]} />)}</View>
        </View>
      )}
      <Card>
        <View style={styles.goal}>
          <Coin s={size.coinLg} />
          <View>
            <Text variant="tiny" color="copperHi">{hasSilver(coins) ? 'SILVER ACHIEVED' : 'KAMALO COINS'}</Text>
            <Text variant="big">{fmt(coins)}</Text>
            <Text color="muted">{inr(coinValue(coins))} tentative value</Text>
          </View>
        </View>
        {expiry.soonCoins ? <Button small label="USE NOW" onPress={() => nav.navigate('RedeemSheet')} /> : null}
        <Text variant="bodyBold">Silver: {fmt(coins)} / {fmt(SILVER)} · {Math.floor(silverPct(coins))}%</Text>
        <ProgressBar pct={silverPct(coins)} />
        {hasSilver(coins) ? null : <Text color="copperHi">{fmt(toSilver(coins))} Coins to go</Text>}
      </Card>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {HOME_CONTENT.ticker.map(x => <Text key={x} color="muted">● {x}</Text>)}
      </ScrollView>
      <Section title={t('Quick actions')}>
        <View style={styles.quick}>
          {quick.map(([label, icon, tone, go]) => (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={go} style={styles.action}>
              <IconBox name={icon} tone={tone} /><Text variant="tiny" color="muted" center>{t(label)}</Text>
            </Pressable>
          ))}
        </View>
      </Section>
      {home.status === 'ready' ? (
        <Section title={t('Spotlight')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
            {OFFERS.filter(o => o.gc || o.partner).slice(0, 5).map(({id}) => (
              <Pressable key={id} accessibilityRole="button" accessibilityLabel={BRANDS[id].n} onPress={() => offer(id)}>
                <Card style={styles.spot}><BrandTile id={id} /><Text variant="bodyBold">{BRANDS[id].n}</Text></Card>
              </Pressable>
            ))}
          </ScrollView>
        </Section>
      ) : null}
      {(ORDER[rewards.preset] ?? ORDER.active).map(k => <React.Fragment key={k}>{sections[k]}</React.Fragment>)}
    </TabShell>
  );
};
const styles = StyleSheet.create({
  gap: {gap: space.sm},
  strip: {gap: space.md, alignItems: 'center'},
  hero: {borderRadius: radius.xl, padding: space.xl, gap: space.sm, minHeight: size.hero},
  between: {flexDirection: 'row', justifyContent: 'space-between'},
  start: {alignSelf: 'flex-start'},
  dots: {flexDirection: 'row', justifyContent: 'center', gap: space.xs},
  dot: {width: size.iconLg, height: space.xs, borderRadius: radius.pill, backgroundColor: colors.lineStrong},
  dotOn: {backgroundColor: colors.copper},
  goal: {flexDirection: 'row', alignItems: 'center', gap: space.md},
  quick: {flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md},
  action: {width: '25%', alignItems: 'center', gap: space.xs},
  recent: {alignItems: 'center', gap: space.xs},
  spot: {width: size.productCard, alignItems: 'center'},
  banner: {borderRadius: radius.xl, padding: space.xl, gap: space.sm},
  warn: {borderColor: colors.warn},
});
