import React, {memo, useDeferredValue, useEffect, useState} from 'react';
import {useNavigation} from '@react-navigation/native';
import {Share, StyleSheet, View} from 'react-native';
import {Avatar, Badge, Button, IconBox, Pop, Reveal, Text} from '../../components/atoms';
import {Card, ChipRow, FormField, ListItem, Row, Stat, StatRow} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import type {RootState} from '../../app/store';
import {DateTimeField} from '../../components/organisms/DateTimePicker';
import {APP_SETTINGS, DOB_START, GENDERS, LANGUAGES} from '../../data/catalog';
import {getReferral, referralLink} from '../../features/auth/api';
import type {AuthState, ProfilePatch} from '../../features/auth/types';
import {changeLang, logoutUser, saveProfileFields} from '../../features/auth/thunks';
import {selectCardLine} from '../../features/card/selectors';
import {loadPrepaid} from '../../features/card/thunks';
import {syncReferral} from '../../features/sync/thunks';
import {isOrder} from '../../features/orders/selectors';
import {noticeActions} from '../../features/notifications/slice';
import {selectCoins} from '../../features/rewards/selectors';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import type {RootParams, ScreenProps} from '../../navigation/types';
import {space} from '../../theme';
import {copy} from '../../utils/clipboard';
import {fmt, fromIsoDate, isoDate} from '../../utils/format';
import {hasSilver, silverPct} from '../../utils/rules';
import {Lang} from '../../types/models';

type Link = 'Travel' | 'Bills' | 'DigitalGold' | 'Vouchers' | 'Hunt' | 'ReferSheet' | 'MyTrips' | 'PersonalDetails' | 'Addresses' | 'Kyc' | 'Language' | 'NotificationSettings' | 'Orders' | 'Transactions' | 'Ledger' | 'Tickets' | 'Wallet' | 'Card' | 'Money' | 'Business' | 'MyShop' | 'Help' | 'HowCoins';
type Sub = string | ((auth: AuthState, state: RootState) => string);
type Group = [string, [Link & keyof RootParams, string, Sub][]];

/** On the first page. They are drawn at once. */
const TOP: Group[] = [
  ['Account', [['PersonalDetails', 'Personal details', 'Name, email, date of birth'], ['Addresses', 'Delivery addresses', 'Where we send your products'], ['Kyc', 'KYC', a => (a.kyc === 'none' ? 'Not started' : a.kyc === 'min' ? 'Minimum done' : 'Full')], ['Language', 'Language', a => (a.lang === 'hi' ? 'हिन्दी' : 'English')], ['NotificationSettings', 'Notifications', 'Choose what we send you']]],
];
/** Further down. They are drawn right after the first page, so that the screen opens sooner. */
const REST: Group[] = [
  ['Services', [
    ['Travel', 'Travel', 'Flights, buses and hotels'],
    ['Bills', 'Pay bills & recharge', 'Electricity, mobile, DTH and more'],
    ['DigitalGold', 'Digital Gold', 'Gold and silver by weight'],
    ['Vouchers', 'Vouchers', 'Gift cards from top brands'],
  ]],
  ['Rewards', [
    ['Hunt', 'Treasure Hunt', 'Play every day for rewards'],
    ['ReferSheet', 'Refer & Earn', 'Bring people to KAMALO'],
  ]],
  ['Activity', [['Orders', 'My Orders', 'Gift cards, bills, products'], ['MyTrips', 'My trips', 'Bookings, status and vouchers'], ['Transactions', 'Transactions', 'Every payment and refund'], ['Ledger', 'Coin ledger', 'Earned, used and expiring Coins'], ['Tickets', 'My tickets', 'Your support requests']]],
  ['Money', [['Wallet', 'KAMALO Wallet', a => (a.kyc === 'none' ? 'Not active' : 'Active')], ['Card', 'Prepaid Card', (_, s) => selectCardLine(s)], ['Money', 'Loans and advances', 'Explore options'], ['Business', 'Kamalopreneur', 'Start your business'], ['MyShop', 'My KAMALO shop', 'Register your shop and take payments']]],
  ['Support', [['Help', 'Help and support', 'FAQs, chat, tickets'], ['HowCoins', 'How Coins work', 'Earning, expiry, Silver and Gold']]],
];

/**
 * Every section below is a memo component that reads only the state it shows, as on the tab screens. All movement runs on
 * the UI thread and ends by itself. Only the counting numbers work in JS, for less than a second.
 */

/** The reward rules are changed in place when the catalog loads. This value changes with them. */
const useRulesAt = () => useAppSelector(s => s.home.catalogAt);

const Head = memo(() => {
  const name = useAppSelector(s => s.auth.name);
  const phone = useAppSelector(s => s.auth.phone);
  const full = useAppSelector(s => s.auth.kyc === 'full');
  useRulesAt();
  const silver = useAppSelector(s => hasSilver(selectCoins(s)));
  return (
    <Reveal style={styles.head}>
      <Pop index={0}><Avatar name={name} /></Pop>
      <View>
        <Text raw variant="title">{name || 'Kamalo User'}</Text>
        <Text color="muted">+91 {phone}</Text>
        <View style={styles.tags}>
          <Pop index={2}><Badge label={full ? 'KYC done' : 'KYC pending'} tone="amber" /></Pop>
          <Pop index={4}><Badge label={silver ? 'Silver' : 'Silver in progress'} tone="violet" /></Pop>
        </View>
      </View>
    </Reveal>
  );
});

const Numbers = memo(() => {
  const coins = useAppSelector(selectCoins);
  const orders = useAppSelector(s => s.orders.items.filter(isOrder).length);
  useRulesAt();
  return <Reveal><StatRow><Stat label="Coins" value={coins} format={fmt} /><Stat label="Silver" value={`${Math.floor(silverPct(coins))}%`} /><Stat label="Orders" value={orders} /></StatRow></Reveal>;
});

const LinkRow = memo(({screen, title, sub}: {screen: Link; title: string; sub: Sub}) => {
  const nav = useNavigation();
  const t = useT();
  const text = useAppSelector(s => (typeof sub === 'function' ? sub(s.auth, s) : sub));
  return <ListItem springy icon="right" title={t(title)} sub={text} onPress={() => nav.navigate(screen as never)} />;
});

const LinkGroup = memo(({group: [name, items]}: {group: Group}) => {
  const t = useT();
  return (
    <Reveal>
      <Text variant="eyebrow" color="muted">{t(name).toUpperCase()}</Text>
      {items.map(([screen, title, sub]) => <LinkRow key={screen} screen={screen} title={title} sub={sub} />)}
    </Reveal>
  );
});

/** Without `Reveal`: this page has no dock below it, so its last block cannot scroll far enough to come in fully. */
const LogOut = memo(() => {
  const nav = useNavigation();
  const t = useT();
  const dispatch = useAppDispatch();
  return (
    <Button variant="ghost" label={t('Log out')} onPress={() => {
      dispatch(logoutUser());
      dispatch(noticeActions.hideBanner());
      nav.reset({index: 0, routes: [{name: 'Login'}]});
    }} />
  );
});

/** The menu says whether the user has a card. A user needs at least minimum KYC to have one. Apart, so that a new KYC level does not redraw the whole screen. */
const CardLoader = () => {
  const dispatch = useAppDispatch();
  const verified = useAppSelector(s => s.auth.kyc !== 'none');
  useEffect(() => {if (verified) {dispatch(loadPrepaid());}}, [dispatch, verified]);
  return null;
};

export const ProfileScreen = ({navigation}: ScreenProps<'Profile'>) => {
  const t = useT();
  const all = useDeferredValue(true, false);
  return (
    <ScreenLayout motion title={t('Profile')} onBack={() => navigation.goBack()}>
      <CardLoader />
      <Head />
      <Numbers />
      {TOP.map(g => <LinkGroup key={g[0]} group={g} />)}
      {all ? <>{REST.map(g => <LinkGroup key={g[0]} group={g} />)}<LogOut /></> : null}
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
  const [dob, setDob] = useState(auth.dob ?? '');
  const [gender, setGender] = useState(auth.gender ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const now: ProfilePatch = {name: name.trim(), email: email.trim(), dob, gender};
    // Only what changed. An empty name, date or gender is not sent, because none of them can be taken back.
    const patch = Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== (auth[k as keyof ProfilePatch] ?? '') && (v || k === 'email'))) as ProfilePatch;
    setBusy(true); setError(null);
    try {
      if (Object.keys(patch).length) {await dispatch(saveProfileFields(patch));}
      toast('Details saved'); navigation.goBack();
    } catch (e) {setError((e as Error).message || 'Could not save this change');} finally {setBusy(false);}
  };
  return (
    <ScreenLayout title={t('Personal details')} onBack={() => navigation.goBack()}>
      <FormField label="Full name" value={name} onChangeText={setName} />
      <FormField label="Email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
      <DateTimeField label="Date of birth" placeholder="Choose your date of birth" disabled={auth.kyc !== 'none' && !!auth.dob} value={fromIsoDate(dob)} onChange={d => setDob(isoDate(d))} maximumDate={new Date()} initialDate={DOB_START} startView="year" />
      <Text variant="small" color="muted">Gender</Text>
      <ChipRow scroll={false} options={GENDERS} value={gender} onChange={setGender} />
      <FormField label="Mobile" editable={false} value={`+91 ${auth.phone}`} />
      {auth.panMasked ? <FormField label="PAN" editable={false} value={auth.panMasked} /> : null}
      {error ? <Text color="bad">{error}</Text> : null}
      <Button label="Save" loading={busy} onPress={save} />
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
        <ListItem key={code} springy left={lang === code ? <Pop index={0}><IconBox name="check" tone="good" /></Pop> : <IconBox name="globe" tone="muted" />} title={name} sub={sub}
          onPress={code === 'en' || code === 'hi' ? () => {dispatch(changeLang(code as Lang)); toast(code === 'hi' ? 'भाषा बदलकर हिन्दी कर दी गई' : 'Language set to English'); navigation.goBack();} : undefined} />
      ))}</Card>
    </ScreenLayout>
  );
};

const REFER_STEPS = [['send', '1. Share your link'], ['user', '2. Your friend joins'], ['star', '3. You both earn Coins']] as const;
export const ReferSheet = ({navigation}: ScreenProps<'ReferSheet'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const code = useAppSelector(s => s.auth.referralCode);
  const [server, setServer] = useState<{url: string; joined: number; text: string} | null>(null);
  useEffect(() => {
    getReferral().then(r => setServer({url: referralLink(r, '', ''), joined: r.joined, text: r.share_text ?? ''})).catch(() => {});
    dispatch(syncReferral());
  }, [dispatch]);
  const link = server?.url || referralLink(null, APP_SETTINGS.links.referralBase, code);
  const share = () => {
    const text = server?.text || APP_SETTINGS.links.shareText;
    // A friend who gets the text must also get the link.
    Share.share({message: text.includes(link) ? text : `${text} ${link}`.trim()}).catch(() => {});
  };
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">Refer & Earn</Text>
      <Card><Text variant="title">{link || 'Your link is not ready yet'}</Text>{server ? <Text color="muted">{server.joined} joined with your link</Text> : null}</Card>
      {code ? <Row label="Your referral code" value={code} /> : null}
      <Button label="Share" icon="send" disabled={!link} onPress={share} />
      <Button variant="ghost" label="Copy" disabled={!link} onPress={() => {copy(link); toast('Link copied');}} />
      <Button variant="link" label="See my Coin history" onPress={() => navigation.replace('Ledger')} />
      {REFER_STEPS.map(([icon, title], i) => <ListItem key={title} title={title} left={<Pop index={i * 3}><IconBox name={icon} tone="copper" /></Pop>} />)}
    </SheetLayout>
  );
};
const styles = StyleSheet.create({
  head: {flexDirection: 'row', gap: space.lg, alignItems: 'center'},
  tags: {flexDirection: 'row', gap: space.sm},
});
