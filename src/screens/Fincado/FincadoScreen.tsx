import React from 'react';
import {useNavigation} from '@react-navigation/native';
import {Button, ProgressBar, Text} from '../../components/atoms';
import {Card, ListItem, Row, Section, Stat, StatRow} from '../../components/molecules';
import {APP_SETTINGS, BOOSTERS, HOME_CONTENT} from '../../data/catalog';
import {selectCoins, selectExpiry, selectTotals} from '../../features/rewards/selectors';
import {env} from '../../services/env';
import {rewardsActions} from '../../features/rewards/slice';
import {noticeActions} from '../../features/notifications/slice';
import {useAppDispatch, useAppSelector} from '../../hooks';
import {copy} from '../../utils/clipboard';
import {coinValue, fmt, inr} from '../../utils/format';
import {GOLD, hasSilver, SILVER, silverPct, toSilver} from '../../utils/rules';
import {TabShell} from '../shared/TabShell';

export const FincadoScreen = () => {
  const nav = useNavigation();
  const dispatch = useAppDispatch();
  const rewards = useAppSelector(s => s.rewards);
  useAppSelector(s => s.home.catalogAt); // redraws this screen when the server's home content arrives
  const referralCode = useAppSelector(s => s.auth.referralCode);
  const coins = useAppSelector(selectCoins);
  const expiry = useAppSelector(selectExpiry);
  const totals = useAppSelector(selectTotals);
  const silver = hasSilver(coins);
  const shop = () => nav.navigate('Tabs', {screen: 'Shop'});
  const refer = () => nav.navigate('ReferSheet');
  return (
    <TabShell>
      <Text variant="h2">FINCADO</Text>
      <Text color="muted">Your KAMALO Journey · mission control</Text>
      <Card>
        <Text variant="tiny" color="copperHi">CURRENT COINS</Text>
        <Text variant="big">{fmt(coins)}</Text>
        <Text color="muted">{inr(coinValue(coins))} tentative value</Text>
        <Text color="amber">{fmt(expiry.next.coins)} Coins expire in {expiry.next.days} days</Text>
        <Button label="REDEEM NOW" onPress={() => nav.navigate('RedeemSheet')} />
      </Card>
      <Card>
        <Text variant="tiny" color="muted">PRIMARY GOAL</Text>
        <Text variant="h3">Silver KAMALO Coin</Text>
        <Text>{fmt(coins)} / {fmt(SILVER)} · {Math.floor(silverPct(coins))}%</Text>
        <ProgressBar pct={silverPct(coins)} />
        <Text color="copperHi">{silver ? 'Silver unlocked' : `${fmt(toSilver(coins))} Coins to go`}</Text>
        {silver ? null : <Button label="EARN MORE" onPress={shop} />}
      </Card>
      <Card>
        <Text variant="h3">Gold KAMALO Coin</Text>
        <Row label="Earning value" value={`${inr(rewards.goldEarn)} / ${inr(GOLD)}`} />
        <ProgressBar pct={(rewards.goldEarn / GOLD) * 100} tone="amber" />
        <Row label="Silver Achievers" value={`${rewards.community} / 100`} />
        <Button variant="ghost" label={silver ? 'Build Community' : 'Reach Silver'} onPress={silver ? refer : () => nav.navigate('Tabs', {screen: 'Home'})} />
      </Card>
      <Section title="Your next best action">
        <Card>
          {BOOSTERS[0] ? <ListItem icon="bolt" tone="violet" title="USE NOW" sub={`${BOOSTERS[0].title} · ${BOOSTERS[0].mult} Coins`} onPress={() => nav.navigate('OfferSheet', {id: BOOSTERS[0].id, booster: true})} /> : null}
          <ListItem icon="auto" tone="sky" title="ACTIVATE" sub="Auto KAMALO" onPress={() => nav.navigate('AutoAdd')} />
          <ListItem icon="users" tone="teal" title="INVITE" sub="Grow your community" onPress={refer} />
        </Card>
      </Section>
      <StatRow><Stat label="Earned" value={fmt(totals.earned)} tone="good" /><Stat label="Used" value={fmt(totals.used)} tone="rose" /></StatRow>
      <StatRow><Stat label="Expired" value={fmt(totals.expired)} tone="faint" /><Stat label="Expiring in 30 days" value={fmt(expiry.within30)} tone="amber" /></StatRow>
      <Card><Text variant="title">Coin split</Text><Row label="Shopping" value="59%" /><Row label="Bills" value="35%" /><Row label="Other" value="6%" /></Card>
      <Section title="Today's Drive">
        <Card>
          <Text color="muted">{rewards.drive.filter(Boolean).length}/4 · finish all for {fmt(HOME_CONTENT.drive.reward)} Coins</Text>
          {HOME_CONTENT.drive.steps.map((d, i) => <ListItem key={d} icon={rewards.drive[i] ? 'check' : 'target'} tone={rewards.drive[i] ? 'good' : 'muted'} title={d} onPress={() => {if (env.useMock) {dispatch(rewardsActions.tickDrive(i));}}} />)}
        </Card>
      </Section>
      <Card><Text variant="title">Your weekly streak</Text><Text variant="h2" color="amber">{rewards.streak} weeks</Text></Card>
      {HOME_CONTENT.deal ? (
        <Card><Text variant="title">{HOME_CONTENT.deal.title}</Text><Text color="muted">{HOME_CONTENT.deal.text}</Text><Button label={HOME_CONTENT.deal.cta} onPress={() => nav.navigate('OfferSheet', {id: HOME_CONTENT.deal?.offerId ?? 'hp'})} /></Card>
      ) : null}
      <Card>
        <Text variant="title">My Community</Text><Row label="Active members" value="87" /><Row label="Community Coins" value="15,000" />
        <Button variant="ghost" label="SHARE WITH COMMUNITY" onPress={refer} />
        <Button variant="link" label="Copy link" onPress={() => {copy(`${APP_SETTINGS.links.referralBase}/${referralCode}`); dispatch(noticeActions.toast('Link copied'));}} />
      </Card>
      <Card>
        <ListItem icon="clock" tone="teal" title="Coin ledger" onPress={() => nav.navigate('Ledger')} />
        <ListItem icon="box" tone="copper" title="My Orders" onPress={() => nav.navigate('Orders')} />
        <ListItem icon="gift" tone="pink" title="Gift vouchers" onPress={() => nav.navigate('Vouchers')} />
        <ListItem icon="star" tone="amber" title="How Coins work" onPress={() => nav.navigate('HowCoins')} />
        <ListItem icon="shop" tone="sky" title="Earn Coins" onPress={shop} />
      </Card>
      <Card><Text variant="title">Rollover</Text><Text color="muted">Unused progress rolls over to next month.</Text></Card>
      <Card><Text variant="title">12-month journey</Text><Row label="Silver" value={silver ? 'Done' : 'In progress'} /><Row label="Gold" value="Next" /></Card>
      <Button label="CONTINUE" onPress={shop} />
    </TabShell>
  );
};
