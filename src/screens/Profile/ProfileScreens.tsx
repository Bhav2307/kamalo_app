import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Avatar, Badge, Button, Text} from '../../components/atoms';
import {Card, FormField, ListItem, Stat, StatRow} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {APP_SETTINGS, LANGUAGES} from '../../data/catalog';
import {getReferral} from '../../features/auth/api';
import {changeLang, logoutUser, saveDetails} from '../../features/auth/thunks';
import {noticeActions} from '../../features/notifications/slice';
import {selectCoins} from '../../features/rewards/selectors';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import type {RootParams, ScreenProps} from '../../navigation/types';
import {space} from '../../theme';
import {copy} from '../../utils/clipboard';
import {fmt} from '../../utils/format';
import {hasSilver, silverPct} from '../../utils/rules';
import {Lang} from '../../types/models';

type Link = 'PersonalDetails' | 'Kyc' | 'Language' | 'NotificationSettings' | 'Orders' | 'Transactions' | 'Ledger' | 'Tickets' | 'Wallet' | 'Card' | 'Money' | 'Business' | 'Help' | 'HowCoins';

export const ProfileScreen = ({navigation}: ScreenProps<'Profile'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const auth = useAppSelector(s => s.auth);
  const orders = useAppSelector(s => s.orders.items.length);
  const coins = useAppSelector(selectCoins);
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
          <Text variant="eyebrow" color="muted">{t(g).toUpperCase()}</Text>
          {items.map(([screen, title, sub]) => <ListItem key={screen} icon="right" title={t(title)} sub={sub} onPress={() => navigation.navigate(screen as never)} />)}
        </View>
      ))}
      <Button variant="ghost" label={t('Log out')} onPress={() => {
        dispatch(logoutUser());
        dispatch(noticeActions.hideBanner());
        navigation.reset({index: 0, routes: [{name: 'Login'}]});
      }} />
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

export const ReferSheet = ({navigation}: ScreenProps<'ReferSheet'>) => {
  const toast = useToast();
  const code = useAppSelector(s => s.auth.referralCode);
  const [server, setServer] = useState<{url: string; joined: number} | null>(null);
  useEffect(() => {
    getReferral().then(r => setServer({url: r.links?.[0]?.url ?? '', joined: r.joined})).catch(() => {});
  }, []);
  const base = APP_SETTINGS.links.referralBase;
  const link = server?.url || (base && code ? `${base}/${code}` : '');
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">Refer & Earn</Text>
      <Card><Text variant="title">{link || 'Your link is not ready yet'}</Text>{server ? <Text color="muted">{server.joined} joined with your link</Text> : null}</Card>
      <Button label="Copy" disabled={!link} onPress={() => {copy(link); toast('Link copied');}} />
      <ListItem icon="send" title="1. Share your link" /><ListItem icon="user" title="2. Your friend joins" /><ListItem icon="star" title="3. You both earn Coins" />
    </SheetLayout>
  );
};
const styles = StyleSheet.create({
  head: {flexDirection: 'row', gap: space.lg, alignItems: 'center'},
  tags: {flexDirection: 'row', gap: space.sm},
});
