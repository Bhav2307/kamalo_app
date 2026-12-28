import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Avatar, Badge, Button, Text} from '../../components/atoms';
import {Card, ChipRow, FormField, ListItem, Row, Stat, StatRow} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {APP_SETTINGS, LANGUAGES, PRESETS} from '../../data/catalog';
import {getReferral} from '../../features/auth/api';
import {env} from '../../services/env';
import {selectTestTools} from '../../features/auth/selectors';
import {changeLang, logoutUser, saveDetails} from '../../features/auth/thunks';
import {moveTimeAhead, resetDemo, sendTestNotification, switchDemoState, toggleFailPayments} from '../../features/testing/thunks';
import {noticeActions} from '../../features/notifications/slice';
import {selectCoins} from '../../features/rewards/selectors';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import type {RootParams, ScreenProps} from '../../navigation/types';
import {mockControls} from '../../services/mockServer';
import {apiLog, clearSelection} from '../../services/apiLog';
import {colors, radius, size, space} from '../../theme';
import {copy} from '../../utils/clipboard';
import {fmt} from '../../utils/format';
import {hasSilver, silverPct} from '../../utils/rules';
import {Preset, Lang} from '../../types/models';

type Link = 'PersonalDetails' | 'Kyc' | 'Language' | 'NotificationSettings' | 'Orders' | 'Transactions' | 'Ledger' | 'Tickets' | 'Wallet' | 'Card' | 'Money' | 'Business' | 'Help' | 'HowCoins';

export const ProfileScreen = ({navigation}: ScreenProps<'Profile'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const toast = useToast();
  const auth = useAppSelector(s => s.auth);
  const preset = useAppSelector(s => s.rewards.preset);
  const orders = useAppSelector(s => s.orders.items.length);
  const coins = useAppSelector(selectCoins);
  const testTools = useAppSelector(selectTestTools);
  const groups: [string, [Link & keyof RootParams, string, string][]][] = [
    ['Account', [['PersonalDetails', 'Personal details', 'Name, email'], ['Kyc', 'KYC', auth.kyc === 'none' ? 'Not started' : auth.kyc === 'min' ? 'Minimum done' : 'Full'], ['Language', 'Language', auth.lang === 'hi' ? 'हिन्दी' : 'English'], ['NotificationSettings', 'Notifications', 'Choose what we send you']]],
    ['Activity', [['Orders', 'My Orders', 'Gift cards, bills, products'], ['Transactions', 'Transactions', 'Every payment and refund'], ['Ledger', 'Coin ledger', 'Earned, used and expiring Coins'], ['Tickets', 'My tickets', 'Your support requests']]],
    ['Money', [['Wallet', 'KAMALO Wallet', auth.kyc === 'none' ? 'Not active' : 'Active'], ['Card', 'Prepaid Card', 'Get your card'], ['Money', 'Loans and advances', 'Explore options'], ['Business', 'Kamalopreneur', 'Start your business']]],
    ['Support', [['Help', 'Help and support', 'FAQs, chat, tickets'], ['HowCoins', 'How Coins work', 'Earning, expiry, Silver and Gold']]],
  ];
  return (
    <ScreenLayout title={t('Profile')} onBack={() => navigation.goBack()}>
      <View style={styles.head}>
        <Avatar name={auth.name} />
        <View>
          <Text variant="title">{auth.name || 'Kamalo User'}</Text>
          <Text color="muted">+91 {auth.phone}</Text>
          <View style={styles.tags}><Badge label={auth.kyc === 'full' ? 'KYC done' : 'KYC pending'} tone="amber" /><Badge label={hasSilver(coins) ? 'Silver' : 'Silver in progress'} tone="violet" /></View>
        </View>
      </View>
      <StatRow><Stat label="Coins" value={fmt(coins)} /><Stat label="Silver" value={`${Math.floor(silverPct(coins))}%`} /><Stat label="Orders" value={String(orders)} /></StatRow>
      {groups.map(([g, items]) => (
        <View key={g}>
          <Text variant="tiny" color="muted">{t(g).toUpperCase()}</Text>
          {items.map(([screen, title, sub]) => <ListItem key={screen} icon="right" title={t(title)} sub={sub} onPress={() => navigation.navigate(screen as never)} />)}
        </View>
      ))}
      {testTools ? <Card>
        <Text variant="title">Testing tools</Text>
        <ListItem icon="clock" tone="teal" title="API activity" sub="Every call the app makes" onPress={() => navigation.navigate('ApiActivity')} />
        <ChipRow scroll={false} options={Object.values(PRESETS).map(p => p.label)} value={PRESETS[preset].label} onChange={label => {
          const key = (Object.keys(PRESETS) as Preset[]).find(k => PRESETS[k].label === label)!;
          dispatch(switchDemoState(key));
          toast(`${label} view`);
          navigation.popTo('Tabs', {screen: 'Home'});
        }} />
        <ListItem icon="close" tone="rose" title="Fail all payments" sub="Test failure and refund screens" toggle={auth.failNext} onPress={() => dispatch(toggleFailPayments())} />
        <ListItem icon="clock" tone="amber" title="Move time 30 days ahead" onPress={() => dispatch(moveTimeAhead())} />
        <ListItem icon="bell" tone="pink" title="Send a test notification" onPress={() => dispatch(sendTestNotification())} />
        <ListItem icon="trash" tone="rose" title="Reset demo data" onPress={() => dispatch(resetDemo())} />
      </Card> : null}
      <Button variant="ghost" label={t('Log out')} onPress={() => {
        dispatch(logoutUser());
        dispatch(noticeActions.hideBanner());
        navigation.reset({index: 0, routes: [{name: 'Login'}]});
      }} />
      {/* <Text variant="small" color="faint" center>KAMALO test build 1.3.0 · React Native clone</Text> */}
    </ScreenLayout>
  );
};

export const PersonalDetailsScreen = ({navigation}: ScreenProps<'PersonalDetails'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const t = useT();
  const auth = useAppSelector(s => s.auth);
  const [name, setName] = useState(auth.name);
  const [email, setEmail] = useState(auth.email);
  return (
    <ScreenLayout title={t('Personal details')} onBack={() => navigation.goBack()}>
      <FormField label="Full name" value={name} onChangeText={setName} />
      <FormField label="Email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
      <FormField label="Mobile" editable={false} value={`+91 ${auth.phone}`} />
      {auth.panMasked ? <FormField label="PAN" editable={false} value={auth.panMasked} /> : null}
      <Button label="Save" onPress={() => {dispatch(saveDetails({name, email})); toast('Details saved'); navigation.goBack();}} />
    </ScreenLayout>
  );
};

export const LanguageScreen = ({navigation}: ScreenProps<'Language'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const t = useT();
  const lang = useAppSelector(s => s.auth.lang);
  return (
    <ScreenLayout title={t('Language')} onBack={() => navigation.goBack()}>
      <Text color="muted">Choose the language for KAMALO.</Text>
      <Card>{LANGUAGES.map(([code, name, sub]) => (
        <ListItem key={code} icon={lang === code ? 'check' : 'globe'} tone={lang === code ? 'good' : 'muted'} title={name} sub={sub}
          onPress={code === 'en' || code === 'hi' ? () => {dispatch(changeLang(code as Lang)); toast(code === 'hi' ? 'भाषा बदलकर हिन्दी कर दी गई' : 'Language set to English'); navigation.goBack();} : undefined} />
      ))}</Card>
    </ScreenLayout>
  );
};

export const ApiActivityScreen = ({navigation}: ScreenProps<'ApiActivity'>) => {
  const [, redraw] = useState(0);
  const [open, setOpen] = useState(clearSelection);
  const speeds = {Fast: 'fast', Normal: 'normal', Slow: 'slow'} as const;
  const set = (change: () => void) => {change(); redraw(n => n + 1);};
  return (
    <ScreenLayout title="API activity" onBack={() => navigation.goBack()}>
      <Card>
        <Text variant="small" color="muted">Network speed</Text>
        <ChipRow options={Object.keys(speeds)} value={mockControls.latency[0].toUpperCase() + mockControls.latency.slice(1)} onChange={v => set(() => {mockControls.latency = speeds[v as keyof typeof speeds];})} />
        <ListItem icon="wifi" tone="rose" title="Simulate server errors" toggle={mockControls.fail} onPress={() => set(() => {mockControls.fail = !mockControls.fail;})} />
        <Button label="Reload home" onPress={() => navigation.popTo('Tabs', {screen: 'Home'})} />
      </Card>
      {apiLog().map(e => (
        <Card key={e.id} onPress={() => setOpen(open === e.id ? '' : e.id)}>
          <Text variant="bodyBold">{e.method} {e.path}</Text>
          <Row label={`${e.ms} ms`} value={String(e.status)} tone={e.status < 300 ? 'good' : 'bad'} />
          {open === e.id ? <View style={styles.code}><Text variant="small">{JSON.stringify({request: e.req, response: e.res}, null, 2)}</Text></View> : null}
        </Card>
      ))}
    </ScreenLayout>
  );
};

export const ReferSheet = ({navigation}: ScreenProps<'ReferSheet'>) => {
  const toast = useToast();
  const code = useAppSelector(s => s.auth.referralCode);
  const [server, setServer] = useState<{url: string; joined: number} | null>(null);
  useEffect(() => {
    if (env.useMock) {return;}
    getReferral().then(r => setServer({url: r.links?.[0]?.url ?? '', joined: r.joined})).catch(() => {});
  }, []);
  const link = server?.url || `${APP_SETTINGS.links.referralBase}/${code}`;
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">Refer & Earn</Text>
      <Card><Text variant="title">{code ? link : 'Your link is not ready yet'}</Text>{server ? <Text color="muted">{server.joined} joined with your link</Text> : null}</Card>
      <Button label="Copy" disabled={!code} onPress={() => {copy(link); toast('Link copied');}} />
      <ListItem icon="send" title="1. Share your link" /><ListItem icon="user" title="2. Your friend joins" /><ListItem icon="star" title="3. You both earn Coins" />
    </SheetLayout>
  );
};
const styles = StyleSheet.create({
  head: {flexDirection: 'row', gap: space.lg, alignItems: 'center'},
  tags: {flexDirection: 'row', gap: space.sm},
  code: {backgroundColor: colors.bg, borderRadius: radius.sm, padding: space.md, borderWidth: size.border, borderColor: colors.line},
});
