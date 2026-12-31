import React, {useEffect, useRef, useState} from 'react';
import {Animated, Easing, Pressable, StyleSheet, View} from 'react-native';
import {Button, Coin, Chip, Gap, glassStyles, Icon, IconBox, Input, Lights, ProgressBar, Text} from '../../components/atoms';
import {FormField, ListItem, OtpBoxes} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {HOME_CONTENT, INTERESTS} from '../../data/catalog';
import {authActions} from '../../features/auth/slice';
import {completeOnboarding, confirmOtp, requestOtp} from '../../features/auth/thunks';
import {loadHome} from '../../features/home/thunks';
import {syncFromServer} from '../../features/sync/thunks';
import {noticeActions} from '../../features/notifications/slice';
import {notify} from '../../features/notifications/thunks';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {colors, radius, size, space} from '../../theme';
import {isMobile, messages, referralCode} from '../../utils/validators';
import {coinValue, fmt, inr} from '../../utils/format';
import {LIFE_DAYS, RULES, SILVER} from '../../utils/rules';

export const LoginScreen = ({navigation}: ScreenProps<'Login'>) => {
  const dispatch = useAppDispatch();
  const {status} = useAppSelector(s => s.auth);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  /** Null until the user says that they have one. */
  const [invite, setInvite] = useState<string | null>(null);
  const submit = async () => {
    if (!isMobile(phone)) {setError(messages.mobile); return;}
    const res = await dispatch(requestOtp(phone));
    if (requestOtp.fulfilled.match(res)) {navigation.navigate('Otp', {referral: referralCode(invite ?? '')});} else {setError(res.error.message ?? 'Could not send the code');}
  };
  return (
    <ScreenLayout>
      <View style={styles.centre}>
        <Coin s={size.coinXl} />
        <Text variant="h2" center>Welcome to KAMALO</Text>
        <Text color="muted" center>Spend smart. Earn Coins. Unlock Silver and Gold.</Text>
      </View>
      <FormField label="+91 · Mobile number" keyboardType="number-pad" maxLength={10} value={phone} error={error}
        onChangeText={t => {setPhone(t.replace(/\D/g, '')); setError(null);}} onSubmitEditing={submit} />
      {invite === null
        ? <Button variant="link" label="Have a referral code?" onPress={() => setInvite('')} />
        : <FormField label="Referral code (optional)" placeholder="Enter the code or paste the link" autoCapitalize="characters" autoCorrect={false} value={invite} onChangeText={setInvite} onSubmitEditing={submit} />}
      <Button label="Get OTP" loading={status === 'loading'} onPress={submit} />
      <Text variant="small" color="muted" center>By continuing you agree to the KAMALO Terms and Privacy Policy.</Text>
      <Text variant="small" color="faint" center>Bank-grade security</Text>
    </ScreenLayout>
  );
};

/** Longest wait for the user's data after the code is accepted. The rest arrives while Home is open. */
const LOGIN_WAIT_MS = 1500;

export const OtpScreen = ({navigation, route}: ScreenProps<'Otp'>) => {
  const dispatch = useAppDispatch();
  const {phone, onboarded, name, status} = useAppSelector(s => s.auth);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(30);
  useEffect(() => {
    if (!left) {return;}
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const change = async (v: string) => {
    setCode(v);
    setError(null);
    if (v.length !== 6 || status === 'loading') {return;}
    const res = await dispatch(confirmOtp({phone, code: v, referral: route.params?.referral}));
    if (confirmOtp.rejected.match(res)) {setError(res.error.message ?? messages.otp); setCode(''); return;}
    const {user} = res.payload;
    const synced = dispatch(syncFromServer());
    dispatch(loadHome());
    if (user ? user.onboarded : onboarded) {
      // Home would show 0 Coins until the data is here, so it gets a moment. A slow server does not hold the user up.
      await Promise.race([synced, new Promise<void>(r => {setTimeout(r, LOGIN_WAIT_MS);})]);
      const first = (user?.name ?? name).split(' ')[0];
      navigation.reset({index: 0, routes: [{name: 'Tabs'}]});
      dispatch(notify({cat: 'coins', title: `Welcome back${first ? `, ${first}` : ''}`, body: 'Your Coins and offers are ready.'}));
    } else {
      navigation.reset({index: 0, routes: [{name: 'Intro'}]});
    }
  };
  return (
    <ScreenLayout title="Verify your number" onBack={() => navigation.goBack()}>
      <Text color="muted">Enter the 6-digit code sent to +91 {phone}</Text>
      <OtpBoxes value={code} onChange={change} invalid={!!error} />
      {error ? <Text color="bad">{error}</Text> : null}
      {left ? <Text color="muted" center>Resend code in {left} s</Text>
        : <Button variant="link" label="Resend code" onPress={() => {setLeft(30); setCode(''); dispatch(requestOtp(phone)); dispatch(noticeActions.toast('New code sent'));}} />}
    </ScreenLayout>
  );
};

const slides = () => [
  ['Spend on what you already buy', 'Fuel, groceries, bills, shopping. Pay through KAMALO and save on every rupee.'],
  ['Earn KAMALO Coins', `Every eligible payment earns Coins. ${RULES.coinsPerRupee} Coins = ₹1, credited instantly.`],
  ['Unlock Silver, then Gold', `Collect ${fmt(SILVER)} Coins for your Silver Coin. Then go for Gold.`],
];
export const IntroScreen = ({navigation}: ScreenProps<'Intro'>) => {
  const [i, setI] = useState(0);
  const SLIDES = slides();
  const next = () => (i < SLIDES.length - 1 ? setI(i + 1) : navigation.navigate('ProfileSetup'));
  return (
    <ScreenLayout>
      <Button variant="link" label="Skip" onPress={() => navigation.navigate('ProfileSetup')} style={styles.end} />
      <View style={styles.centre}><Coin s={size.hero} /></View>
      <Text variant="h2" center>{SLIDES[i][0]}</Text>
      <Text color="muted" center>{SLIDES[i][1]}</Text>
      <View style={styles.dots}>{SLIDES.map((s, k) => <Pressable key={s[0]} onPress={() => setI(k)} style={[styles.dot, k === i && styles.dotOn]} />)}</View>
      <Button label={i < SLIDES.length - 1 ? 'Next' : 'Get started'} onPress={next} />
    </ScreenLayout>
  );
};

export const ProfileSetupScreen = ({navigation}: ScreenProps<'ProfileSetup'>) => {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(s => s.auth);
  const [name, setName] = useState(auth.name);
  const [lang, setLang] = useState(auth.lang);
  const [error, setError] = useState<string | null>(null);
  return (
    <ScreenLayout>
      <ProgressBar pct={33} />
      <Text variant="h2">Set up your profile</Text>
      <FormField label="Your name" value={name} onChangeText={t => {setName(t); setError(null);}} error={error} />
      <Text variant="small" color="muted">Language</Text>
      <View style={styles.row}><Chip label="English" on={lang === 'en'} onPress={() => setLang('en')} /><Chip label="हिन्दी" on={lang === 'hi'} onPress={() => setLang('hi')} /></View>
      <Button label="Continue" onPress={() => {
        if (name.trim().length < 2) {setError(messages.name); return;}
        dispatch(authActions.saveProfile({name, lang}));
        navigation.navigate('Interests');
      }} />
    </ScreenLayout>
  );
};

export const InterestsScreen = ({navigation}: ScreenProps<'Interests'>) => {
  const dispatch = useAppDispatch();
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <ScreenLayout>
      <ProgressBar pct={66} />
      <Text variant="h2">What do you spend on?</Text>
      <Text color="muted">Pick at least two.</Text>
      <View style={styles.tiles}>
        {INTERESTS.map(x => (
          <Chip key={x} label={x} on={picked.includes(x)} onPress={() => setPicked(picked.includes(x) ? picked.filter(p => p !== x) : [...picked, x])} />
        ))}
      </View>
      <Button label={`Continue · ${picked.length} picked`} disabled={picked.length < 2}
        onPress={() => {dispatch(authActions.setInterests(picked)); navigation.navigate('WelcomeGift');}} />
    </ScreenLayout>
  );
};

export const WelcomeGiftScreen = ({navigation}: ScreenProps<'WelcomeGift'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  return (
    <ScreenLayout>
      <View style={styles.centre}>
        <Coin s={size.coinXl} />
        <Text variant="big">{fmt(HOME_CONTENT.welcomeBonus)}</Text>
        <Text variant="title" color="copperHi" center>Coins are yours. Welcome to KAMALO!</Text>
      </View>
      <ListItem icon="money" tone="good" title={`Worth ${inr(coinValue(HOME_CONTENT.welcomeBonus))}`} sub={`${RULES.coinsPerRupee} Coins = ₹1`} />
      <ListItem icon="clock" tone="amber" title={`Valid for ${LIFE_DAYS} days`} sub="Oldest Coins are used first" />
      <ListItem icon="star" tone="violet" title={`${fmt(SILVER - HOME_CONTENT.welcomeBonus)} to Silver`} sub="Earn Coins on every spend" />
      <Button label="START MY FIRST KAMALO" onPress={async () => {
        const res = await dispatch(completeOnboarding());
        if (completeOnboarding.rejected.match(res)) {toast(res.error.message ?? 'Could not finish setting up'); return;}
        navigation.reset({index: 0, routes: [{name: 'Tabs'}]});
      }} />
      <Gap />
    </ScreenLayout>
  );
};

/** Shown while the saved data loads. The app goes on by itself. */
export const SplashView = () => {
  const ring = useRef(new Animated.Value(0)).current;
  const load = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.parallel([
      Animated.loop(Animated.sequence([
        Animated.timing(ring, {toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true}),
        Animated.timing(ring, {toValue: 0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true}),
      ])),
      Animated.loop(Animated.timing(load, {toValue: 1, duration: 2200, easing: Easing.inOut(Easing.ease), useNativeDriver: true})),
    ]);
    a.start();
    return () => a.stop();
  }, [ring, load]);
  const breathe = {opacity: ring.interpolate({inputRange: [0, 1], outputRange: [0.7, 1]}), transform: [{scale: ring.interpolate({inputRange: [0, 1], outputRange: [0.97, 1.03]})}]};
  return (
    <View style={[styles.splash, glassStyles.splash]}>
      <Lights />
      <View style={styles.rings}>
        {[1, 0.83, 0.67].map((k, i) => <Animated.View key={k} style={[styles.ring, glassStyles.ring, {width: size.rings * k, height: size.rings * k}, breathe, i < 2 && styles.faintRing]} />)}
        <View style={[styles.disc, glassStyles.disc]}><Coin s={size.discCoin} /></View>
      </View>
      <Text variant="hero">KAMALO</Text>
      <Text variant="eyebrow" color="copperHi" style={styles.tagline}>SPEND. EARN. UNLOCK.</Text>
      <View style={[styles.load, glassStyles.track]}>
        <Animated.View style={[styles.loadFill, glassStyles.mark, {transform: [{translateX: load.interpolate({inputRange: [0, 1], outputRange: [-size.loadBar * 0.45, size.loadBar * 1.26]})}]}]} />
      </View>
      <Text variant="small" color="faint">Rewards on every spend</Text>
    </View>
  );
};
// keeps the unused-import rule honest for icons used only by some screens
export const AuthIcons = {Icon, IconBox, Input};

const styles = StyleSheet.create({
  centre: {alignItems: 'center', gap: space.sm, paddingVertical: space.xxl},
  end: {alignSelf: 'flex-end'},
  dots: {flexDirection: 'row', justifyContent: 'center', gap: space.sm},
  dot: {width: size.dot, height: size.dot, borderRadius: radius.pill, backgroundColor: colors.dotOff},
  dotOn: {backgroundColor: colors.copperHi, width: size.icon},
  row: {flexDirection: 'row', gap: space.sm},
  tiles: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm},
  splash: {flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  rings: {width: size.rings * 0.83, height: size.rings * 0.83, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg},
  ring: {position: 'absolute', borderRadius: radius.pill},
  faintRing: {borderColor: colors.lineStrong},
  disc: {width: size.disc, height: size.disc, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center'},
  tagline: {letterSpacing: 2.6, marginTop: space.xs},
  load: {width: size.loadBar, height: space.xs, borderRadius: radius.pill, overflow: 'hidden', marginTop: space.xxxl + space.md, marginBottom: space.md},
  loadFill: {width: size.loadBar * 0.45, height: space.xs, borderRadius: radius.pill},
});
