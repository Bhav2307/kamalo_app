import React, {useState} from 'react';
import {useNavigation} from '@react-navigation/native';
import {Pressable, StyleSheet, View} from 'react-native';
import {Button, Icon, ProgressBar, Text, Toggle} from '../../components/atoms';
import {Card, EmptyState, ListItem, PinPad, Row, SearchBar, Section, Stat, StatRow} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {APP_SETTINGS, AUTO_CATEGORIES, COMMUNITY_EMPTY} from '../../data/catalog';
import {selectAutoTotals, selectCommunity, selectMandates} from '../../features/auto/selectors';
import {selectTestTools} from '../../features/auth/selectors';
import {createMandate, removeMandate, sendPreDebitAlert, toggleMandate} from '../../features/auto/thunks';
import {notify} from '../../features/notifications/thunks';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {colors, radius, size, space} from '../../theme';
import {coinValue, fmt, fmtDate, inr} from '../../utils/format';
import {autoCoins, DAY, mandateMax, SILVER} from '../../utils/rules';
import {TabShell} from '../shared/TabShell';

export const AutoScreen = () => {
  const nav = useNavigation();
  const t = useT();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const list = useAppSelector(selectMandates);
  const totals = useAppSelector(selectAutoTotals);
  const community = useAppSelector(selectCommunity) ?? COMMUNITY_EMPTY;
  return (
    <TabShell>
      <View style={styles.between}><Text variant="h2">{t('Auto KAMALO')}</Text><Button small label="Add" icon="plus" onPress={() => nav.navigate('AutoAdd')} /></View>
      <Text color="muted">Set up your regular payments once and keep earning every month.</Text>
      <StatRow><Stat label="Active mandates" value={String(totals.count)} /><Stat label="Monthly Kharcha" value={inr(totals.monthly)} /></StatRow>
      <StatRow><Stat label="Coins this month" value={fmt(totals.coins)} tone="copperHi" /><Stat label="Tentative value" value={inr(coinValue(totals.coins))} /></StatRow>
      <Card>
        <Text variant="title">Silver in {totals.coins ? Math.ceil(SILVER / totals.coins) : '—'} months from Auto KAMALO alone</Text>
        <ProgressBar pct={((totals.coins * 12) / SILVER) * 100} tone="copper" />
        <Text color="muted">Work once, earn every month: {fmt(totals.coins * 12)} Coins a year.</Text>
      </Card>
      <Section title="Your mandates">
        {list.length ? (
          <Card>
            {list.map(m => (
              <ListItem key={m.id} icon="auto" tone="sky" title={m.n} sub={`${inr(m.amt)} · next ${m.next}`} onPress={() => nav.navigate('MandateDetails', {id: m.id})}
                right={<Toggle label={`${m.n} on or off`} on={m.on} onPress={() => {dispatch(toggleMandate(m.id)); toast(m.on ? `${m.n} paused` : `${m.n} resumed`);}} />} />
            ))}
          </Card>
        ) : <EmptyState text="No automatic payments yet." action="+ Add" onAction={() => nav.navigate('AutoAdd')} />}
      </Section>
      <Button variant="ghost" label="SEE RECOMMENDED APPS" onPress={() => nav.navigate('AutoAdd')} />
      <Card>
        <Text variant="title">Community</Text>
        <Row label="Members you invited" value={fmt(community.invited)} /><Row label="Active this month" value={fmt(community.active)} /><Row label="Community Coins" value={fmt(community.coins)} />
        <Button label="INVITE YOUR COMMUNITY" onPress={() => nav.navigate('ReferSheet')} />
      </Card>
      <Card><Text variant="title">This month</Text><Row label="Spending" value={fmt(community.month.spending)} /><Row label="Auto KAMALO" value={fmt(community.month.autoCoins)} /><Row label="Community" value={fmt(community.month.communityCoins)} /><Row label="Total" value={`${fmt(community.month.total)} Coins`} tone="copperHi" /></Card>
    </TabShell>
  );
};

export const AutoAddSheet = ({navigation}: ScreenProps<'AutoAdd'>) => {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<{n: string; amt: number} | null>(null);
  const groups = AUTO_CATEGORIES.map(g => ({...g, items: g.items.filter(([n]) => `${g.g} ${n}`.toLowerCase().includes(q.toLowerCase()))})).filter(g => g.items.length);
  const step = (d: number) => picked && setPicked({...picked, amt: Math.min(APP_SETTINGS.autoLimits.max, Math.max(APP_SETTINGS.autoLimits.min, picked.amt + d))});
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      {picked ? (
        <>
          <Text variant="h3">{picked.n}</Text>
          <Text color="muted">Monthly spending</Text>
          <View style={styles.stepper}>
            {[-500, -100].map(d => <Pressable key={d} accessibilityLabel={`${d}`} onPress={() => step(d)} style={styles.step}><Text variant="bodyBold">{d}</Text></Pressable>)}
            <Text variant="h2">{inr(picked.amt)}</Text>
            {[100, 500].map(d => <Pressable key={d} accessibilityLabel={`+${d}`} onPress={() => step(d)} style={styles.step}><Text variant="bodyBold">+{d}</Text></Pressable>)}
          </View>
          <Row label="Coins per month" value={fmt(autoCoins(picked.amt))} tone="copperHi" />
          <Row label="Coins per year" value={fmt(autoCoins(picked.amt) * 12)} />
          <ProgressBar pct={((autoCoins(picked.amt) * 12) / SILVER) * 100} tone="copper" />
          <Button label="ACTIVATE AUTO KAMALO" onPress={() => navigation.replace('AutoApprove', {purpose: picked.n, amount: picked.amt})} />
        </>
      ) : (
        <>
          <Text variant="h3">Add Auto KAMALO</Text>
          <SearchBar placeholder="Search" value={q} onChangeText={setQ} />
          {groups.length ? groups.map(g => (
            <View key={g.g}>
              <Text variant="small" color="muted">{g.g}</Text>
              {g.items.map(([n, amt]) => <ListItem key={n} icon="auto" tone="sky" title={n} sub={`${inr(amt)} a month`} right={<Button small label="ADD" onPress={() => setPicked({n, amt})} />} />)}
            </View>
          )) : <EmptyState text="Nothing matches." />}
        </>
      )}
    </SheetLayout>
  );
};

export const AutoApproveScreen = ({navigation, route}: ScreenProps<'AutoApprove'>) => {
  const {purpose, amount} = route.params;
  const dispatch = useAppDispatch();
  const {status, error} = useAppSelector(s => s.auto);
  const [step, setStep] = useState<'terms' | 'pin' | 'done'>('terms');
  const [pin, setPin] = useState('');
  const [id, setId] = useState('');
  const approve = async () => {
    const res = await dispatch(createMandate({purpose, amount}));
    if (createMandate.fulfilled.match(res)) {
      setId(res.payload.id);
      setStep('done');
      dispatch(notify({cat: 'auto', title: 'AutoPay active', body: `${purpose} · ${inr(amount)} a month.`, link: {screen: 'MandateDetails', params: {id: res.payload.id}}}));
    } else {setStep('terms'); setPin('');}
  };
  return (
    <ScreenLayout title="Approve AutoPay" onBack={() => navigation.goBack()}>
      {step === 'terms' ? (
        <>
          <Card>
            <Row label="Merchant" value="KAMALO" /><Row label="Purpose" value={purpose} /><Row label="Maximum per debit" value={inr(mandateMax(amount))} />
            <Row label="Frequency" value="Monthly" /><Row label="Starts" value={fmtDate(Date.now() + APP_SETTINGS.autoLimits.startAfterDays * DAY)} /><Row label="Valid until" value={fmtDate(Date.now() + APP_SETTINGS.autoLimits.validDays * DAY)} />
          </Card>
          <Text variant="small" color="muted">As per RBI rules you are told before every debit and can cancel at any time.</Text>
          {error ? <Text color="bad">{error}</Text> : null}
          <Button label="Approve with UPI PIN" onPress={() => setStep('pin')} />
          <Button variant="ghost" label="Not now" onPress={() => navigation.goBack()} />
        </>
      ) : step === 'pin' ? (
        <>
          <Text variant="h3" center>Enter UPI PIN</Text>
          {status === 'loading' ? <Text center color="muted">Setting up…</Text> : <PinPad length={6} value={pin} onChange={setPin} onSubmit={approve} />}
        </>
      ) : (
        <>
          <View style={styles.done}><Icon name="check" color="good" size={size.coinXl} /><Text variant="h2">AutoPay active</Text><Text color="muted">{id}</Text></View>
          <Button label="Go to Auto KAMALO" onPress={() => navigation.navigate('Tabs', {screen: 'Auto'})} />
        </>
      )}
    </ScreenLayout>
  );
};

export const MandateDetailsScreen = ({navigation, route}: ScreenProps<'MandateDetails'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const m = useAppSelector(s => s.auto.mandates.find(x => x.id === route.params.id));
  const testTools = useAppSelector(selectTestTools);
  const [confirm, setConfirm] = useState(false);
  if (!m) {return <ScreenLayout title="Mandate" onBack={() => navigation.goBack()}><EmptyState text="Mandate not found." /></ScreenLayout>;}
  return (
    <ScreenLayout title={m.n} onBack={() => navigation.goBack()}>
      <Card><Text variant="big">{inr(m.amt)}</Text><Text color="muted">every month · {m.on ? 'Active' : 'Paused'}</Text></Card>
      <Card><Row label="Mandate ID" value={m.id} /><Row label="Next debit" value={m.next} /><Row label="Maximum" value={inr(mandateMax(m.amt))} /></Card>
      <Section title="Past debits">
        {m.history.length ? <Card>{m.history.map(h => <Row key={h.ts} label={fmtDate(h.ts)} value={`${inr(h.amt)} · ${h.ok ? 'Paid' : 'Failed'}`} />)}</Card> : <Text color="muted">No debits yet.</Text>}
      </Section>
      {testTools ? <Button variant="ghost" label="Test: send pre-debit alert" onPress={() => dispatch(sendPreDebitAlert(m.id))} /> : null}
      <Button label={m.on ? 'Pause' : 'Resume'} onPress={() => dispatch(toggleMandate(m.id))} />
      {confirm ? (
        <Card style={styles.danger}>
          <Text variant="title">Cancel AutoPay?</Text>
          <Button variant="ghost" label="Keep it" onPress={() => setConfirm(false)} />
          <Button label="Cancel AutoPay" onPress={() => {navigation.goBack(); dispatch(removeMandate(m.id)); toast('AutoPay cancelled');}} />
        </Card>
      ) : <Button variant="ghost" label="Cancel" onPress={() => setConfirm(true)} />}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  between: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  stepper: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  step: {paddingHorizontal: space.sm, paddingVertical: space.sm, borderRadius: radius.sm, borderWidth: size.border, borderColor: colors.lineStrong},
  done: {alignItems: 'center', gap: space.md, paddingVertical: space.xxxl},
  danger: {borderColor: colors.bad},
});
