import React from 'react';
import {useNavigation} from '@react-navigation/native';
import {Button, IconBox, ProgressBar, Text} from '../../components/atoms';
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

export const FincadoScreen = () => {
  const nav = useNavigation();
  const dispatch = useAppDispatch();
  const rewards = useAppSelector(s => s.rewards);
  useAppSelector(s => s.home.catalogAt); // redraws this screen when the server's home content arrives
  const referralCode = useAppSelector(s => s.auth.referralCode);
  const coins = useAppSelector(selectCoins);
  const expiry = useAppSelector(selectExpiry);
  const totals = useAppSelector(selectTotals);
  const community = useAppSelector(selectCommunity) ?? COMMUNITY_EMPTY;
  const {breakdown, journey} = rewards;
  const silver = hasSilver(coins);
  const shop = () => nav.navigate('Tabs', {screen: 'Shop'});
  const refer = () => nav.navigate('ReferSheet');
  return (
    <TabShell>
      <Text variant="h2">FINCADO</Text>
      <Text color="muted">Your KAMALO Journey · mission control</Text>
      <Card>
        <Text variant="eyebrow" color="copperHi">CURRENT COINS</Text>
        <Text variant="big">{fmt(coins)}</Text>
        <Text color="muted">{inr(coinValue(coins))} tentative value</Text>
        {expiry.next.coins ? <Text color="amber">{fmt(expiry.next.coins)} Coins expire in {expiry.next.days} days</Text> : null}
        <Button label="REDEEM NOW" onPress={() => nav.navigate('RedeemSheet')} />
      </Card>
      <Card>
        <Text variant="eyebrow" color="muted">PRIMARY GOAL</Text>
        <Text variant="h3">Silver KAMALO Coin</Text>
        <Text>{fmt(coins)} / {fmt(SILVER)} · {Math.floor(silverPct(coins))}%</Text>
        <ProgressBar pct={silverPct(coins)} />
        <Text color="muted">{silver ? 'Silver unlocked' : `${fmt(toSilver(coins))} Coins to go`}</Text>
        {silver ? null : <Button label="EARN MORE" onPress={shop} />}
      </Card>
      <Card>
        <Text variant="h3">Gold KAMALO Coin</Text>
        <Row label="Earning value" value={`${inr(rewards.goldEarn)} / ${inr(GOLD)}`} />
        <ProgressBar pct={(rewards.goldEarn / GOLD) * 100} />
        <Row label="Silver Achievers" value={journey?.goldTarget ? `${rewards.community} / ${journey.goldTarget}` : String(rewards.community)} />
        <Button variant="ghost" label={silver ? 'Build Community' : 'Reach Silver'} onPress={silver ? refer : () => nav.navigate('Tabs', {screen: 'Home'})} />
      </Card>
      <Section title="Your next best action">
        <Card>
          {BOOSTERS[0] ? <ListItem icon="bolt" tone="violet" accent title="USE NOW" sub={`${BOOSTERS[0].title} · ${BOOSTERS[0].mult} Coins`} onPress={() => nav.navigate('OfferSheet', {id: BOOSTERS[0].id, booster: true})} /> : null}
          <ListItem icon="auto" tone="sky" accent title="ACTIVATE" sub="Auto KAMALO" onPress={() => nav.navigate('AutoAdd')} />
          <ListItem icon="users" tone="teal" accent title="INVITE" sub="Grow your community" onPress={refer} />
        </Card>
      </Section>
      <StatRow><Stat label="Earned" value={fmt(totals.earned)} tone="good" /><Stat label="Used" value={fmt(totals.used)} tone="rose" /></StatRow>
      <StatRow><Stat label="Expired" value={fmt(totals.expired)} tone="soft" /><Stat label="Expiring in 30 days" value={fmt(expiry.within30)} tone="amber" /></StatRow>
      {breakdown?.length ? <Card><Text variant="title">Coin split</Text>{breakdown.map(b => <Row key={b.key} label={b.label} value={`${b.percent}%`} />)}</Card> : null}
      {HOME_CONTENT.drive.steps.length ? <Section title="Today's Drive">
        <Card>
          <Text color="muted">{rewards.drive.filter(Boolean).length}/{HOME_CONTENT.drive.steps.length} · finish all for {fmt(HOME_CONTENT.drive.reward)} Coins</Text>
          {HOME_CONTENT.drive.steps.map((d, i) => <ListItem key={d} left={<IconBox name={rewards.drive[i] ? 'check' : 'target'} tone={rewards.drive[i] ? 'good' : 'muted'} s={size.iconBox - space.sm} round />} title={d} />)}
        </Card>
      </Section> : null}
      <Card><Text variant="title">Your weekly streak</Text><Text variant="h2" color="copperDot">{rewards.streak} weeks</Text></Card>
      {HOME_CONTENT.deal ? (
        <Card><Text variant="title">{HOME_CONTENT.deal.title}</Text><Text color="muted">{HOME_CONTENT.deal.text}</Text><Button label={HOME_CONTENT.deal.cta} onPress={() => HOME_CONTENT.deal && nav.navigate('OfferSheet', {id: HOME_CONTENT.deal.offerId})} /></Card>
      ) : null}
      <Card>
        <Text variant="title">My Community</Text><Row label="Active members" value={fmt(community.active)} /><Row label="Community Coins" value={fmt(community.coins)} />
        <Button variant="ghost" label="SHARE WITH COMMUNITY" onPress={refer} />
        <Button variant="link" label="Copy link" disabled={!referralCode || !APP_SETTINGS.links.referralBase} onPress={() => {copy(`${APP_SETTINGS.links.referralBase}/${referralCode}`); dispatch(noticeActions.toast('Link copied'));}} />
      </Card>
      <Card>
        <ListItem icon="clock" tone="teal" title="Coin ledger" onPress={() => nav.navigate('Ledger')} />
        <ListItem icon="box" tone="copper" title="My Orders" onPress={() => nav.navigate('Orders')} />
        <ListItem icon="gift" tone="pink" title="Gift vouchers" onPress={() => nav.navigate('Vouchers')} />
        <ListItem icon="star" tone="amber" title="How Coins work" onPress={() => nav.navigate('HowCoins')} />
        <ListItem icon="shop" tone="sky" title="Earn Coins" onPress={shop} />
      </Card>
      {journey?.rollover ? <Card><Text variant="title">{journey.rollover.title}</Text><Text color="muted">{journey.rollover.text}</Text></Card> : null}
      {journey?.milestones.length ? <Card><Text variant="title">12-month journey</Text>{journey.milestones.map(m => <Row key={m.id} label={m.title} value={STAGE[m.status]} />)}</Card> : null}
      <Button label="CONTINUE" onPress={shop} />
    </TabShell>
  );
};
