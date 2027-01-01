import React, {memo, useCallback, useDeferredValue, useMemo} from 'react';
import {ScrollView, StyleSheet, useWindowDimensions, View} from 'react-native';
import {useIsFocused, useNavigation} from '@react-navigation/native';
import {BrandTile, Button, CoinFlip, CountUp, Gradient, Icon, IconBox, IconName, Pop, ProgressBar, Reveal, Text, Touch} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, ListItem, SearchBar, Section, Skeleton, Ticker} from '../../components/molecules';
import {bannerHeight, bannerWidth, HeroCarousel} from '../../components/organisms/HeroCarousel';
import {BoosterCarousel, OfferList, ProductList} from '../../components/organisms/OfferList';
import {APP_SETTINGS, BOOSTERS, BRANDS, HERO, HeroSlide, HOME_CONTENT, MART_CATEGORIES, MERCHANTS, OFFERS, PRODUCTS, SYNONYMS} from '../../data/catalog';
import {selectHunt} from '../../features/hunt/selectors';
import type {Launch} from '../../features/launch/types';
import {homeActions} from '../../features/home/slice';
import {loadHome} from '../../features/home/thunks';
import {syncFromServer} from '../../features/sync/thunks';
import {selectCoins, selectExpiry} from '../../features/rewards/selectors';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import {colors, radius, size, space, Tone} from '../../theme';
import {coinValue, days, fmt, inr} from '../../utils/format';
import {GOLD, hasSilver, SILVER, silverPct, toSilver} from '../../utils/rules';
import {LaunchPhoto, LaunchPrice, timeTag} from '../Launch/parts';
import {TabShell} from '../shared/TabShell';

const ORDER: Record<string, string[]> = {
  new: ['welcome', 'hot', 'search', 'boosters', 'money', 'biz', 'work', 'auto', 'mart', 'launch', 'hunt', 'streak', 'gold', 'final'],
  active: ['hot', 'search', 'recent', 'boosters', 'close', 'money', 'biz', 'work', 'auto', 'mart', 'launch', 'hunt', 'streak', 'gold', 'expiry', 'final'],
  near: ['close', 'boosters', 'hot', 'search', 'recent', 'auto', 'money', 'biz', 'work', 'mart', 'launch', 'hunt', 'streak', 'gold', 'final'],
  silver: ['gold', 'boosters', 'auto', 'hot', 'search', 'recent', 'money', 'biz', 'work', 'mart', 'launch', 'hunt', 'streak', 'final'],
  expiring: ['expiry', 'boosters', 'hot', 'search', 'recent', 'close', 'money', 'biz', 'work', 'auto', 'mart', 'launch', 'hunt', 'streak', 'gold', 'final'],
};

/**
 * Every section below is a memo component that reads only the state it shows. So typing in the search box or a new
 * Mart pick renders that one section, and not the whole screen.
 */

/** The links of this screen. They stay the same between renders. */
const useGo = () => {
  const nav = useNavigation();
  return useMemo(() => ({
    to: nav.navigate,
    offer: (id: string, booster?: boolean) => nav.navigate('OfferSheet', {id, booster}),
    tab: (screen: 'Shop' | 'Auto' | 'Fincado') => nav.navigate('Tabs', {screen}),
  }), [nav]);
};
/** Loading only counts while there is nothing to show. A refresh keeps the old content on the screen. */
const useCatalog = () => {
  useAppSelector(s => s.home.catalogAt);
  return useAppSelector(s => (s.home.status === 'loading' && OFFERS.length ? 'ready' : s.home.status));
};

const Hero = memo(() => {
  const go = useGo();
  const dispatch = useAppDispatch();
  const status = useCatalog();
  const catalogAt = useAppSelector(s => s.home.catalogAt);
  const visible = useIsFocused();
  const screen = useWindowDimensions().width;
  // The catalog is filled in place, so a new list tells the carousel about new banners.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const slides = useMemo(() => [...HERO], [catalogAt]);
  /** A server-set target such as offer:hp, booster:blk, tab:Shop or screen:Bills. Without one the banner opens the shop. */
  const run = useCallback((h: HeroSlide) => {
    const [kind, arg] = (h.a ?? '').split(':');
    if (kind === 'offer' && arg && BRANDS[arg]) {return go.offer(arg);}
    if (kind === 'booster' && arg && BRANDS[arg]) {return go.offer(arg, true);}
    if (kind === 'tab' && (arg === 'Shop' || arg === 'Auto' || arg === 'Fincado')) {return go.tab(arg);}
    if (kind === 'screen' && (arg === 'Bills' || arg === 'Wallet' || arg === 'Vouchers' || arg === 'Card' || arg === 'Money' || arg === 'Ledger' || arg === 'Orders')) {return go.to(arg);}
    return go.tab('Shop');
  }, [go]);
  if (status === 'loading') {return <Skeleton height={bannerHeight(bannerWidth(screen))} />;}
  if (status === 'error') {return <ErrorState title="Couldn't load offers" text="Check your connection and try again." onRetry={() => dispatch(loadHome())} />;}
  return slides.length ? <Reveal><HeroCarousel slides={slides} onPress={run} visible={visible} /></Reveal> : null;
});

const Coins = memo(() => {
  const go = useGo();
  const coins = useAppSelector(selectCoins);
  const expiry = useAppSelector(selectExpiry);
  return (
    <Reveal>
      <Card>
        <View style={styles.goal}>
          <CoinFlip s={size.coinLg} turn={coins} />
          <View>
            <Text variant="eyebrow" color="copperHi">{hasSilver(coins) ? 'SILVER ACHIEVED' : 'KAMALO COINS'}</Text>
            <CountUp variant="big" value={coins} format={fmt} />
            <Text color="muted">{inr(coinValue(coins))} tentative value</Text>
          </View>
        </View>
        {expiry.soonCoins ? <Button small label="USE NOW" onPress={() => go.to('RedeemSheet')} /> : null}
        <Text variant="bodyBold">Silver: {fmt(coins)} / {fmt(SILVER)} · {Math.floor(silverPct(coins))}%</Text>
        <ProgressBar pct={silverPct(coins)} />
        {hasSilver(coins) ? null : <Text color="muted">{fmt(toSilver(coins))} Coins to go</Text>}
      </Card>
    </Reveal>
  );
});

const News = memo(() => {
  const catalogAt = useAppSelector(s => s.home.catalogAt);
  const visible = useIsFocused();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const items = useMemo(() => [...HOME_CONTENT.ticker], [catalogAt]);
  return items.length ? <Ticker items={items} visible={visible} /> : null;
});

const QuickActions = memo(() => {
  const go = useGo();
  const t = useT();
  const quick: [string, IconName, Tone, () => void][] = [
    ['Pay bills', 'receipt', 'good', () => go.to('Bills')], ['Recharge', 'phone', 'sky', () => go.to('BillPay', {category: 'Mobile'})],
    ['Travel', 'plane', 'sky', () => go.to('Travel')], ['Digital Gold', 'star', 'amber', () => go.to('DigitalGold')],
    ['Wallet', 'wallet', 'violet', () => go.to('Wallet')], ['Card', 'card', 'pink', () => go.to('Card')],
    ['Loans', 'percent', 'sky', () => go.to('Money')], ['Vouchers', 'gift', 'pink', () => go.to('Vouchers')],
    ['Treasure Hunt', 'target', 'lime', () => go.to('Hunt')], ['Refer & Earn', 'users', 'teal', () => go.to('ReferSheet')],
    ['Coin ledger', 'clock', 'teal', () => go.to('Ledger')], ['My Orders', 'box', 'copper', () => go.to('Orders')],
  ];
  return (
    <Reveal>
      <Section title={t('Quick actions')}>
        <View style={styles.quick}>
          {quick.map(([label, icon, tone, onPress], i) => (
            <Touch key={label} to={0.88} accessibilityLabel={label} onPress={onPress} style={styles.action}>
              <Pop index={i}><IconBox name={icon} tone={tone} s={size.back} /></Pop><Text variant="small" color="soft" center>{t(label)}</Text>
            </Touch>
          ))}
        </View>
      </Section>
    </Reveal>
  );
});

const Spotlight = memo(() => {
  const go = useGo();
  const t = useT();
  if (useCatalog() !== 'ready') {return null;}
  return (
    <Reveal>
      <Section title={t('Spotlight')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.strip}>
          {OFFERS.filter(o => o.gc || o.partner).slice(0, 5).map(({id}) => (
            <Touch key={id} accessibilityLabel={BRANDS[id].n} onPress={() => go.offer(id)}>
              <Card style={styles.spot}><BrandTile id={id} s={size.iconBox - space.sm} /><Text variant="small" color="soft">{BRANDS[id].n}</Text></Card>
            </Touch>
          ))}
        </ScrollView>
      </Section>
    </Reveal>
  );
});

const Welcome = memo(() => {
  const go = useGo();
  useCatalog();
  const welcome = APP_SETTINGS.welcomeOffer;
  if (!welcome) {return null;}
  return (
    <Reveal>
      <Section title="Welcome to KAMALO">
        <Card><Text>Your first {inr(welcome.denomination)} {BRANDS[welcome.offerId]?.n ?? ''} gift card saves {inr(welcome.save)} and earns {fmt(welcome.coins)} Coins.</Text>
          <Button label="START MY FIRST KAMALO" onPress={() => go.to('OfferSheet', {id: welcome.offerId, first: true})} /></Card>
        <OfferList offers={OFFERS.filter(o => o.gc).slice(0, 3)} onPress={o => go.offer(o.id)} />
      </Section>
    </Reveal>
  );
});

const HotOffers = memo(() => {
  const go = useGo();
  const t = useT();
  const status = useCatalog();
  return (
    <Reveal>
      <Section title={t('KAMALO Hottest Offers')} action={t('See all')} onAction={() => go.tab('Shop')}>
        {status === 'loading' ? <><Skeleton /><Skeleton /><Skeleton /></> : status === 'error' ? <Text color="muted">Offers are not available right now.</Text>
          : <OfferList offers={OFFERS.slice(0, 8)} onPress={o => go.offer(o.id)} />}
      </Section>
    </Reveal>
  );
});

const Search = memo(() => {
  const go = useGo();
  const t = useT();
  const dispatch = useAppDispatch();
  useCatalog();
  const search = useAppSelector(s => s.home.search);
  const q = search.trim().toLowerCase();
  const term = SYNONYMS[q] ?? q;
  const found = q ? OFFERS.filter(o => BRANDS[o.id].n.toLowerCase().includes(term) || BRANDS[o.id].c.toLowerCase().includes(term)) : [];
  const results = found.length === 1 && found[0].gc
    ? [1, 2, 5].map(k => ({...found[0], spend: found[0].spend * k, save: found[0].save * k, coins: found[0].coins * k}))
    : found;
  return (
    <Reveal>
      <Section>
        <SearchBar placeholder={t('What are you looking for?')} value={search} onChangeText={v => {dispatch(homeActions.setSearch(v));}} />
        {q ? (results.length
          ? <View style={styles.gap}>{results.map(o => <OfferList key={`${o.id}${o.spend}`} offers={[o]} onPress={() => go.offer(o.id)} />)}</View>
          : <EmptyState text={`No offers for "${search}" today.`} />) : null}
      </Section>
    </Reveal>
  );
});

const Recent = memo(() => {
  const go = useGo();
  const t = useT();
  useCatalog();
  const recent = useAppSelector(s => s.rewards.recent).filter(id => BRANDS[id] && OFFERS.some(o => o.id === id));
  if (!recent.length) {return null;}
  return (
    <Reveal>
      <Section title={t('Recently Used')}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.strip}>
          {recent.map(id => (
            <Touch key={id} to={0.9} accessibilityLabel={BRANDS[id].n} onPress={() => go.offer(id)} style={styles.recent}>
              <BrandTile id={id} s={size.coinLg} /><Text variant="tiny" color="muted">{BRANDS[id].n}</Text>
            </Touch>
          ))}
        </ScrollView>
      </Section>
    </Reveal>
  );
});

const Boosters = memo(() => {
  const go = useGo();
  const t = useT();
  if (useCatalog() !== 'ready' || !BOOSTERS.length) {return null;}
  return <Reveal><Section title={t('Booster Offers')}><BoosterCarousel items={BOOSTERS} onPress={b => go.offer(b.id, true)} /></Section></Reveal>;
});

const CloseToSilver = memo(() => {
  const go = useGo();
  const t = useT();
  useCatalog();
  const coins = useAppSelector(selectCoins);
  if (hasSilver(coins)) {return null;}
  return (
    <Reveal>
      <Card>
        <Text variant="h3">{t('Want Silver faster?')}</Text>
        <Text color="muted">Only {fmt(toSilver(coins))} Coins to go</Text>
        {[...OFFERS].sort((a, b) => b.coins - a.coins).slice(0, 3).map(o => <ListItem key={o.id} left={<BrandTile id={o.id} />} title={`Use ${BRANDS[o.id].n}`} sub={`+${fmt(o.coins)} Coins`} onPress={() => go.offer(o.id)} />)}
        <Button label="Reach Silver Faster" onPress={() => go.tab('Fincado')} />
      </Card>
    </Reveal>
  );
});

const Money = memo(() => {
  const go = useGo();
  const t = useT();
  return (
    <Reveal>
      <Card>
        <Text variant="h3">{t('Want Money?')}</Text>
        <ListItem icon="money" tone="good" title="Apply for a loan" onPress={() => go.to('Loan')} />
        <ListItem icon="receipt" tone="sky" title="My loan applications" onPress={() => go.to('MyLoans')} />
        <ListItem icon="star" tone="amber" title="Raise Funds" onPress={() => go.to('RaiseFunds')} />
        <Button variant="ghost" label="Explore Money Options" onPress={() => go.to('Money')} />
      </Card>
    </Reveal>
  );
});

const Business = memo(() => {
  const go = useGo();
  const t = useT();
  const open = useAppSelector(s => !!s.business.shop);
  return (
    <Reveal>
      <Section title={t('Become a KAMALOPRENEUR')}>
        <Card><Text color="muted">Open your own small shop and earn with KAMALO.</Text>
          <Button label={open ? 'OPEN MY BUSINESS' : 'START MY BUSINESS'} onPress={() => go.to('Business')} /></Card>
      </Section>
    </Reveal>
  );
});

const Work = memo(() => {
  const go = useGo();
  const t = useT();
  return (
    <Reveal>
      <Section title={t('Make your money work harder')}>
        <Card>
          <ListItem icon="wallet" tone="violet" title="KAMALO PPI Wallet" sub="Spend → Save → Earn Coins" onPress={() => go.to('Wallet')} />
          <ListItem icon="card" tone="rose" title="KAMALO Prepaid Card" sub="Everyday payments + rewards" onPress={() => go.to('Card')} />
          <ListItem icon="star" tone="amber" title="Digital Gold" sub="Gold and silver by weight" onPress={() => go.to('DigitalGold')} />
          <ListItem icon="users" tone="teal" title="Refer & Earn" sub="Bring people to KAMALO" onPress={() => go.to('ReferSheet')} />
          <ListItem icon="auto" tone="sky" title="Auto KAMALO" sub="Automate recurring payments" onPress={() => go.tab('Auto')} />
        </Card>
      </Section>
    </Reveal>
  );
});

const Auto = memo(() => {
  const go = useGo();
  return (
    <Reveal>
      <Gradient name="teal" decorated style={styles.banner}>
        <Text variant="h3" color="white">Set it once. Earn monthly.</Text>
        <Text color="white">Automate bills and earn every month.</Text>
        <Button label="ACTIVATE AUTO KAMALO" onPress={() => go.tab('Auto')} />
      </Gradient>
    </Reveal>
  );
});

const Mart = memo(() => {
  const go = useGo();
  const dispatch = useAppDispatch();
  useCatalog();
  const pick = useAppSelector(s => s.home.mart);
  // The stored pick may not exist in the server's list, so fall back to the list's first entry.
  const mart = MART_CATEGORIES.includes(pick) ? pick : MART_CATEGORIES[0] ?? '';
  const deals = mart === 'Deals' ? PRODUCTS.filter(p => (p.m - p.p) / p.m >= 0.25) : PRODUCTS.filter(p => p.cat === mart);
  return (
    <Reveal>
      <Section title="KAMALO Mart">
        <ChipRow options={MART_CATEGORIES} value={mart} onChange={v => dispatch(homeActions.setMart(v))} />
        {mart === 'Local'
          ? <Card>{MERCHANTS.map(m => <ListItem key={m.n} icon="store" tone="lime" title={m.n} sub={`${m.c} · ${m.d}`} onPress={() => go.to('MerchantSheet', {name: m.n})} />)}</Card>
          : !deals.length ? <EmptyState text="Nothing here yet." /> : <ProductList products={deals} onPress={p => go.to('ProductSheet', {name: p.n})} />}
      </Section>
    </Reveal>
  );
});

const LaunchCard = ({launch: l, width}: {launch: Launch; /** Full width without it. */ width?: number}) => {
  const go = useGo();
  const skew = useAppSelector(s => s.launch.skew);
  const open = () => go.to('Launch', {id: l.id});
  return (
    <Card style={[styles.launch, width !== undefined && {width}]}>
      <Touch to={0.98} accessibilityLabel={l.product.name} onPress={open}><LaunchPhoto launch={l} height={size.launchPhoto} time={timeTag(l, Date.now() + skew)} /></Touch>
      <View style={styles.launchBody}>
        <Text variant="title" numberOfLines={2}>{l.product.name}</Text>
        {l.status === 'live' || l.status === 'upcoming' ? <LaunchPrice launch={l} /> : null}
        {l.me.won ? <Text variant="bodyBold" color="good">You won the lucky draw!</Text>
          : l.draw ? <View style={styles.launchDraw}><Icon name="gift" color="amber" size={size.iconSm} /><Text variant="small" color="soft" numberOfLines={1} style={styles.launchPrize}>Lucky draw · {l.draw.prize}</Text></View> : null}
        <Button style={styles.launchGo} label={l.me.canSpin ? 'SPIN THE WHEEL' : 'VIEW LAUNCH'} onPress={open} />
      </View>
    </Card>
  );
};
const Launches = ({live}: {live: boolean}) => {
  const items = useAppSelector(s => s.launch.items);
  // Without a lucky draw there is nothing to tell once it is over.
  const shown = items.filter(l => l.status !== 'off' && (l.status === 'live') === live && (live || l.status === 'upcoming' || l.draw));
  // The next card shows at the edge, so that the user sees there is more.
  const width = Math.min(useWindowDimensions().width, size.maxWidth) - 2 * space.lg - space.xxxl;
  if (!shown.length) {return null;}
  return (
    <Reveal>
      <Section title={live ? 'Product launch' : 'Launches and results'}>
        {shown.length === 1 ? <LaunchCard launch={shown[0]} /> : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={width + space.md} decelerationRate="fast" style={styles.bleed} contentContainerStyle={styles.launches}>
            {shown.map(l => <LaunchCard key={l.id} launch={l} width={width} />)}
          </ScrollView>
        )}
      </Section>
    </Reveal>
  );
};
/** A running launch is at the top of the page. Coming and finished ones are further down. */
const LiveLaunch = memo(() => <Launches live />);
const OtherLaunches = memo(() => <Launches live={false} />);

/** A short view of the treasure hunt. The whole of it is on its own screen. */
const Hunt = memo(() => {
  const go = useGo();
  const t = useT();
  const goal = useAppSelector(s => selectHunt(s)?.goal);
  const cards = useAppSelector(s => selectHunt(s)?.cards.length ?? 0);
  if (!goal) {return null;}
  return (
    <Reveal>
      <Section title={t('KAMALO Treasure Hunt')}>
        <Card>
          <Text color="muted">{goal.rewarded ? `Daily goal complete · ${fmt(goal.coins)} Coins added` : `${goal.completed}/${goal.total} done · complete all for ${fmt(goal.coins)} Coins`}</Text>
          <ProgressBar pct={goal.total ? (goal.completed / goal.total) * 100 : 0} />
          {cards ? <Text color="amber">Cards to open: {cards}</Text> : null}
          <Button label="OPEN TREASURE HUNT" onPress={() => go.to('Hunt')} />
        </Card>
      </Section>
    </Reveal>
  );
});

const Streak = memo(() => {
  const t = useT();
  const streak = useAppSelector(s => s.rewards.streak);
  return <Reveal><Section title={t('Keep your KAMALO Streak')}><Card><Text variant="h2" color="copperDot">{days(streak)}</Text></Card></Section></Reveal>;
});

const Gold = memo(() => {
  const go = useGo();
  const t = useT();
  const silver = useAppSelector(s => hasSilver(selectCoins(s)));
  const goldEarn = useAppSelector(s => s.rewards.goldEarn);
  const community = useAppSelector(s => s.rewards.community);
  const goldTarget = useAppSelector(s => s.rewards.journey?.goldTarget);
  return (
    <Reveal>
      <Section title={t('Your Gold Journey')}>
        <Card>
          {silver ? (
            <><Text variant="title">{inr(goldEarn)} / {inr(GOLD)}</Text><ProgressBar pct={(goldEarn / GOLD) * 100} />
              <Text color="muted">{community}{goldTarget ? `/${goldTarget}` : ''} Silver Achievers</Text><Button label="BUILD MY COMMUNITY" onPress={() => go.to('ReferSheet')} /></>
          ) : <Text color="muted">Locked. Reach Silver first.</Text>}
        </Card>
      </Section>
    </Reveal>
  );
});

const Expiry = memo(() => {
  const go = useGo();
  const expiry = useAppSelector(selectExpiry);
  if (!expiry.soonCoins) {return null;}
  return (
    <Reveal>
      <Card style={styles.warn}>
        <Text variant="title" color="amber">{fmt(expiry.soonCoins)} Coins expire in {expiry.soonDays} days</Text>
        <Button label="REDEEM COINS" onPress={() => go.to('RedeemSheet')} />
      </Card>
    </Reveal>
  );
});

const Final = memo(() => {
  const go = useGo();
  const t = useT();
  return <Reveal><Button label={t('CONTINUE MY KAMALO JOURNEY')} onPress={() => go.tab('Fincado')} /></Reveal>;
});

const SECTIONS: Record<string, React.ComponentType> = {
  welcome: Welcome, hot: HotOffers, search: Search, recent: Recent, boosters: Boosters, close: CloseToSilver, money: Money, biz: Business,
  work: Work, auto: Auto, mart: Mart, launch: OtherLaunches, hunt: Hunt, streak: Streak, gold: Gold, expiry: Expiry, final: Final,
};
/** Sections drawn with the first frame. The rest follows right after it, so the screen opens faster. */
const FIRST = 1;

export const HomeScreen = () => {
  const dispatch = useAppDispatch();
  const preset = useAppSelector(s => s.rewards.preset);
  const refreshing = useAppSelector(s => s.home.status === 'loading' && OFFERS.length > 0);
  const refresh = useCallback(() => {dispatch(loadHome()); dispatch(syncFromServer());}, [dispatch]);
  const all = useDeferredValue(true, false);
  const order = ORDER[preset] ?? ORDER.active;
  return (
    <TabShell motion onRefresh={refresh} refreshing={refreshing}>
      <Hero />
      <LiveLaunch />
      <Coins />
      <News />
      <QuickActions />
      <Spotlight />
      {(all ? order : order.slice(0, FIRST)).map(k => {
        const Part = SECTIONS[k];
        return <Part key={k} />;
      })}
    </TabShell>
  );
};
const styles = StyleSheet.create({
  gap: {gap: space.sm},
  bleed: {marginHorizontal: -space.lg, overflow: 'visible'},
  strip: {gap: space.md, alignItems: 'center', paddingHorizontal: space.lg},
  /** All cards are as high as the highest one. */
  launches: {gap: space.md, paddingHorizontal: space.lg},
  launch: {padding: space.none, gap: space.none, overflow: 'hidden'},
  launchBody: {flexGrow: 1, padding: space.lg, gap: space.xs},
  launchDraw: {flexDirection: 'row', alignItems: 'center', gap: space.xs},
  launchPrize: {flex: 1},
  /** At the bottom of every card, however much text is above it. */
  launchGo: {marginTop: 'auto', paddingTop: space.sm},
  goal: {flexDirection: 'row', alignItems: 'center', gap: space.md},
  quick: {flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md},
  action: {width: '25%', alignItems: 'center', gap: space.xs},
  recent: {alignItems: 'center', gap: space.xs},
  spot: {width: size.spotW, height: size.spotH, padding: space.none, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md},
  banner: {borderRadius: radius.xl, padding: space.xl, gap: space.sm},
  warn: {borderColor: colors.warn},
});
