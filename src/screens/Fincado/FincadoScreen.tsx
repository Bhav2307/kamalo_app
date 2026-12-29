import React, {memo, useCallback, useMemo} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {shallowEqual} from 'react-redux';
import {Button, CoinFlip, CountUp, IconBox, Pop, ProgressBar, Reveal, Text} from '../../components/atoms';
import {Card, ListItem, Row, Section, Stat, StatRow} from '../../components/molecules';
import {APP_SETTINGS, BOOSTERS, COMMUNITY_EMPTY, HOME_CONTENT} from '../../data/catalog';
import {selectCommunity} from '../../features/auto/selectors';
import {selectCoins, selectExpiry, selectTotals} from '../../features/rewards/selectors';
import {noticeActions} from '../../features/notifications/slice';
import {useAppDispatch, useAppSelector} from '../../hooks';
import {size, space} from '../../theme';
import {copy} from '../../utils/clipboard';
import {coinValue, fmt, inr} from '../../utils/format';
import {GOLD, hasSilver, SILVER, silverPct, toSilver} from '../../utils/rules';
import {TabShell} from '../shared/TabShell';

const STAGE = {locked: 'Next', in_progress: 'In progress', done: 'Done'} as const;

/**
 * Every section below is a memo component that reads only the state it shows, as on Home, Shop and Auto. So a new streak
 * draws the streak, and not the whole screen.
 *
 * All movement runs on the UI thread and ends by itself. Only the Coins count up in JS, for less than a second.
 * `Reveal` needs its blocks to be direct children of the page.
 */

/** The catalog and the reward rules are changed in place. This value changes with them. */
const useCatalogAt = () => useAppSelector(s => s.home.catalogAt);
/** The links that more than one section uses. They stay the same between renders. */
const useGo = () => {
  const nav = useNavigation();
  return useMemo(() => ({
    to: nav.navigate,
    shop: () => nav.navigate('Tabs', {screen: 'Shop'}),
    home: () => nav.navigate('Tabs', {screen: 'Home'}),
    refer: () => nav.navigate('ReferSheet'),
  }), [nav]);
};

const Title = memo(() => <Reveal><Text variant="h2">FINCADO</Text><Text color="muted">Your KAMALO Journey · mission control</Text></Reveal>);

/** The coin turns when the tab opens and when the Coins change. */
const Coins = memo(() => {
  const go = useGo();
  const coins = useAppSelector(selectCoins);
  const next = useAppSelector(s => selectExpiry(s).next.coins);
  const days = useAppSelector(s => selectExpiry(s).next.days);
  useCatalogAt();
  return (
    <Reveal><Card>
      <View style={styles.coins}>
        <CoinFlip s={size.coinLg} turn={coins} />
        <View style={styles.grow}>
          <Text variant="eyebrow" color="copperHi">CURRENT COINS</Text>
          <CountUp variant="big" value={coins} format={fmt} />
          <Text color="muted">{inr(coinValue(coins))} tentative value</Text>
        </View>
      </View>
      {next ? <Text color="amber">{fmt(next)} Coins expire in {days} days</Text> : null}
      <Button label="REDEEM NOW" onPress={() => go.to('RedeemSheet')} />
    </Card></Reveal>
  );
});

const Silver = memo(() => {
  const go = useGo();
  const coins = useAppSelector(selectCoins);
  useCatalogAt();
  const silver = hasSilver(coins);
  return (
    <Reveal><Card>
      <Text variant="eyebrow" color="muted">PRIMARY GOAL</Text>
      <Text variant="h3">Silver KAMALO Coin</Text>
      <Text>{fmt(coins)} / {fmt(SILVER)} · {Math.floor(silverPct(coins))}%</Text>
      <ProgressBar pct={silverPct(coins)} />
      <Text color="muted">{silver ? 'Silver unlocked' : `${fmt(toSilver(coins))} Coins to go`}</Text>
      {silver ? null : <Button label="EARN MORE" onPress={go.shop} />}
    </Card></Reveal>
  );
});

const Gold = memo(() => {
  const go = useGo();
  const silver = useAppSelector(s => hasSilver(selectCoins(s)));
  const goldEarn = useAppSelector(s => s.rewards.goldEarn);
  const achievers = useAppSelector(s => s.rewards.community);
  const target = useAppSelector(s => s.rewards.journey?.goldTarget);
  useCatalogAt();
  return (
    <Reveal><Card>
      <Text variant="h3">Gold KAMALO Coin</Text>
      <Row label="Earning value" value={`${inr(goldEarn)} / ${inr(GOLD)}`} />
      <ProgressBar pct={(goldEarn / GOLD) * 100} />
      <Row label="Silver Achievers" value={target ? `${achievers} / ${target}` : String(achievers)} />
      <Button variant="ghost" label={silver ? 'Build Community' : 'Reach Silver'} onPress={silver ? go.refer : go.home} />
    </Card></Reveal>
  );
});

const NextAction = memo(() => {
  const go = useGo();
  useCatalogAt();
  const booster = BOOSTERS[0];
  return (
    <Reveal><Section title="Your next best action">
      <Card>
        {booster ? <ListItem icon="bolt" tone="violet" accent title="USE NOW" sub={`${booster.title} · ${booster.mult} Coins`} onPress={() => go.to('OfferSheet', {id: booster.id, booster: true})} /> : null}
        <ListItem icon="auto" tone="sky" accent title="ACTIVATE" sub="Auto KAMALO" onPress={() => go.to('AutoAdd')} />
        <ListItem icon="users" tone="teal" accent title="INVITE" sub="Grow your community" onPress={go.refer} />
      </Card>
    </Section></Reveal>
  );
});

const Totals = memo(() => {
  const totals = useAppSelector(selectTotals);
  const within30 = useAppSelector(s => selectExpiry(s).within30);
  return (
    <>
      <Reveal><StatRow><Stat label="Earned" value={fmt(totals.earned)} tone="good" /><Stat label="Used" value={fmt(totals.used)} tone="rose" /></StatRow></Reveal>
      <Reveal><StatRow><Stat label="Expired" value={fmt(totals.expired)} tone="soft" /><Stat label="Expiring in 30 days" value={fmt(within30)} tone="amber" /></StatRow></Reveal>
    </>
  );
});

const Split = memo(() => {
  const breakdown = useAppSelector(s => s.rewards.breakdown);
  return breakdown?.length ? <Reveal><Card><Text variant="title">Coin split</Text>{breakdown.map(b => <Row key={b.key} label={b.label} value={`${b.percent}%`} />)}</Card></Reveal> : null;
});

/** The new key makes the check pop up when a step is done. */
const Step = memo(({title, done}: {title: string; done: boolean}) => (
  <ListItem title={title} left={<Pop key={done ? 'done' : 'open'} index={0}><IconBox name={done ? 'check' : 'target'} tone={done ? 'good' : 'muted'} s={size.iconBox - space.sm} round /></Pop>} />
));
const Drive = memo(() => {
  const drive = useAppSelector(s => s.rewards.drive, shallowEqual);
  useCatalogAt();
  const {steps, reward} = HOME_CONTENT.drive;
  return steps.length ? (
    <Reveal><Section title="Today's Drive">
      <Card>
        <Text color="muted">{drive.filter(Boolean).length}/{steps.length} · finish all for {fmt(reward)} Coins</Text>
        {steps.map((d, i) => <Step key={d} title={d} done={!!drive[i]} />)}
      </Card>
    </Section></Reveal>
  ) : null;
});

const Streak = memo(() => {
  const streak = useAppSelector(s => s.rewards.streak);
  return <Reveal><Card><Text variant="title">Your weekly streak</Text><Text variant="h2" color="copperDot">{streak} weeks</Text></Card></Reveal>;
});

const Deal = memo(() => {
  const go = useGo();
  useCatalogAt();
  const {deal} = HOME_CONTENT;
  return deal ? <Reveal><Card><Text variant="title">{deal.title}</Text><Text color="muted">{deal.text}</Text><Button label={deal.cta} onPress={() => go.to('OfferSheet', {id: deal.offerId})} /></Card></Reveal> : null;
});

const Community = memo(() => {
  const go = useGo();
  const dispatch = useAppDispatch();
  const referralCode = useAppSelector(s => s.auth.referralCode);
  const active = useAppSelector(s => (selectCommunity(s) ?? COMMUNITY_EMPTY).active);
  const coins = useAppSelector(s => (selectCommunity(s) ?? COMMUNITY_EMPTY).coins);
  useCatalogAt();
  const copyLink = useCallback(() => {copy(`${APP_SETTINGS.links.referralBase}/${referralCode}`); dispatch(noticeActions.toast('Link copied'));}, [dispatch, referralCode]);
  return (
    <Reveal><Card>
      <Text variant="title">My Community</Text><Row label="Active members" value={fmt(active)} /><Row label="Community Coins" value={fmt(coins)} />
      <Button variant="ghost" label="SHARE WITH COMMUNITY" onPress={go.refer} />
      <Button variant="link" label="Copy link" disabled={!referralCode || !APP_SETTINGS.links.referralBase} onPress={copyLink} />
    </Card></Reveal>
  );
});

const Links = memo(() => {
  const go = useGo();
  return (
    <Reveal><Card>
      <ListItem icon="clock" tone="teal" title="Coin ledger" onPress={() => go.to('Ledger')} />
      <ListItem icon="box" tone="copper" title="My Orders" onPress={() => go.to('Orders')} />
      <ListItem icon="gift" tone="pink" title="Gift vouchers" onPress={() => go.to('Vouchers')} />
      <ListItem icon="star" tone="amber" title="How Coins work" onPress={() => go.to('HowCoins')} />
      <ListItem icon="shop" tone="sky" title="Earn Coins" onPress={go.shop} />
    </Card></Reveal>
  );
});

const JourneyCards = memo(() => {
  const journey = useAppSelector(s => s.rewards.journey);
  return (
    <>
      {journey?.rollover ? <Reveal><Card><Text variant="title">{journey.rollover.title}</Text><Text color="muted">{journey.rollover.text}</Text></Card></Reveal> : null}
      {journey?.milestones.length ? <Reveal><Card><Text variant="title">12-month journey</Text>{journey.milestones.map(m => <Row key={m.id} label={m.title} value={STAGE[m.status]} />)}</Card></Reveal> : null}
    </>
  );
});

const Continue = memo(() => {
  const go = useGo();
  return <Reveal><Button label="CONTINUE" onPress={go.shop} /></Reveal>;
});

export const FincadoScreen = () => (
  <TabShell motion>
    <Title />
    <Coins />
    <Silver />
    <Gold />
    <NextAction />
    <Totals />
    <Split />
    <Drive />
    <Streak />
    <Deal />
    <Community />
    <Links />
    <JourneyCards />
    <Continue />
  </TabShell>
);
const styles = StyleSheet.create({
  coins: {flexDirection: 'row', alignItems: 'center', gap: space.lg},
  grow: {flex: 1},
});
