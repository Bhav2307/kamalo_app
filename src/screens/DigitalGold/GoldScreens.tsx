import React, {useCallback, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {Button, Text, Toggle} from '../../components/atoms';
import {Band, Card, EmptyState, ErrorState, FormField, ListItem, Skeleton, Stat, StatRow} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {AUGMONT_PAGES} from '../../data/augmont';
import {sendGoldKyc} from '../../features/digitalGold/api';
import {grams} from '../../features/digitalGold/math';
import {selectDigitalGold} from '../../features/digitalGold/selectors';
import {loadGoldHome, loadRates, openGoldAccount} from '../../features/digitalGold/thunks';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {size} from '../../theme';
import {digits} from '../../utils/format';
import {isEmail, isPinCode, messages} from '../../utils/validators';
import {PoweredBy, Prices} from './parts';

/** Augmont's own check of the user. The PAN reaches them with the account, or later through `sendGoldKyc`. */
const KycNote = ({hasPan, onVerify}: {hasPan: boolean; onVerify: () => void}) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    setBusy(true);
    setError(null);
    try {await sendGoldKyc(); toast('Your PAN details were sent'); await dispatch(loadGoldHome());} catch (e) {setError((e as Error).message);}
    setBusy(false);
  };
  return (
    <Card>
      <Text variant="bodyBold">Your gold account KYC is not complete yet</Text>
      <Text color="muted">{hasPan ? 'Your details are being checked. If this takes long, send them again.' : 'Verify your PAN to complete it.'}</Text>
      {error ? <Text color="bad">{error}</Text> : null}
      {hasPan ? <Button small variant="ghost" label="Send details again" loading={busy} onPress={send} /> : <Button small label="Verify PAN" onPress={onVerify} />}
    </Card>
  );
};

/** A holding is shown whatever the KYC of the app says. Only opening an account waits for the PAN. */
export const DigitalGoldScreen = ({navigation}: ScreenProps<'DigitalGold'>) => {
  const dispatch = useAppDispatch();
  const hasPan = useAppSelector(s => s.auth.kyc !== 'none');
  const {home, openTrade} = useAppSelector(selectDigitalGold);
  const [error, setError] = useState<string | null>(null);
  const [pulling, setPulling] = useState(false);
  const refresh = useCallback(async () => {
    setError(null);
    const res = await dispatch(loadGoldHome());
    if (loadGoldHome.rejected.match(res)) {setError(res.error.message ?? messages.unknown);}
  }, [dispatch]);
  useFocusEffect(useCallback(() => {refresh();}, [refresh]));
  const pull = async () => {
    setPulling(true);
    await Promise.all([refresh(), dispatch(loadRates())]);
    setPulling(false);
  };
  const verify = () => navigation.navigate('Kyc');
  return (
    <ScreenLayout title="Digital Gold" onBack={() => navigation.goBack()} onRefresh={pull} refreshing={pulling}>
      {!home ? (
        error ? <ErrorState title="Could not load your gold account" text={error} onRetry={refresh} /> : <Skeleton height={size.hero} />
      ) : home.registered ? (
        <>
          {error ? <Text color="bad">{error}</Text> : null}
          <StatRow><Stat label="Digital Gold" value={grams(home.gold)} tone="copperHi" /><Stat label="Digital Silver" value={grams(home.silver)} /></StatRow>
          {home.kycStatus && home.kycStatus.toLowerCase() !== 'approved' ? <KycNote hasPan={hasPan} onVerify={verify} /> : null}
          {openTrade ? (
            <Card><ListItem icon="clock" tone="amber" title="Confirming your last trade" sub="Tap to check it" onPress={() => navigation.navigate('GoldTrade', {side: openTrade.side, metal: openTrade.metal})} /></Card>
          ) : (
            <>
              <Button label="Buy" icon="plus" onPress={() => navigation.navigate('GoldTrade', {side: 'buy'})} />
              {home.gold > 0 || home.silver > 0 ? <Button variant="ghost" label="Sell" icon="money" onPress={() => navigation.navigate('GoldTrade', {side: 'sell', metal: home.gold > 0 ? 'gold' : 'silver'})} /> : null}
            </>
          )}
          <Card>
            <ListItem icon="box" tone="amber" title="Gold coin delivery" sub="Get your gold or silver at home as coins" onPress={() => navigation.navigate('GoldCoins')} />
            <ListItem icon="receipt" tone="teal" title="History" sub="Your buys and sales" onPress={() => navigation.navigate('GoldHistory')} />
          </Card>
        </>
      ) : (
        <>
          <Band g="copper" eyebrow="24K 999 Purity" title="Own gold and silver by weight" text="Pay from your KAMALO Wallet." />
          {hasPan ? <Button label="Open gold account" onPress={() => navigation.navigate('GoldRegister')} /> : (
            <><Text color="muted">Verify your PAN first. You need it to open the account and to add wallet money.</Text><Button label="Verify PAN" onPress={verify} /></>
          )}
        </>
      )}
      <Prices home={home?.registered ? home : undefined} />
      <Text variant="small" color="muted" center>Digital Gold · 24K 999 Purity</Text>
      <PoweredBy />
    </ScreenLayout>
  );
};

type Fields = 'pincode' | 'email' | 'form';
export const GoldRegisterScreen = ({navigation}: ScreenProps<'GoldRegister'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const {name, email: savedEmail} = useAppSelector(s => s.auth);
  const [pincode, setPincode] = useState('');
  const [email, setEmail] = useState(savedEmail);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const submit = async () => {
    const mail = email.trim();
    const found: typeof errors = {
      ...(isPinCode(pincode) ? {} : {pincode: messages.pinCode}),
      ...(mail && !isEmail(mail) ? {email: messages.email} : {}),
      ...(consent ? {} : {form: messages.consent}),
    };
    setErrors(found);
    if (Object.keys(found).length) {return;}
    setBusy(true);
    const res = await dispatch(openGoldAccount({pincode, ...(mail ? {email: mail} : {})}));
    setBusy(false);
    if (openGoldAccount.rejected.match(res)) {setErrors({form: res.error.message ?? messages.unknown}); return;}
    toast('Your gold account is open');
    navigation.goBack();
  };
  return (
    <ScreenLayout title="Open gold account" onBack={() => navigation.goBack()}>
      {!name.trim() ? (
        <Card>
          <Text variant="bodyBold">Add your name first</Text>
          <Text color="muted">The gold account needs the name in your profile.</Text>
          <Button small label="Update name" onPress={() => navigation.navigate('PersonalDetails')} />
        </Card>
      ) : (
        <>
          <Text color="muted">One account holds both your gold and your silver.</Text>
          <FormField label="PIN code" keyboardType="number-pad" maxLength={6} editable={!busy} value={pincode} error={errors.pincode} onChangeText={v => {setPincode(digits(v)); setErrors({});}} />
          <FormField label="Email (optional)" keyboardType="email-address" autoCapitalize="none" editable={!busy} value={email} error={errors.email} onChangeText={v => {setEmail(v); setErrors({});}} />
          <ListItem title="I agree to the Terms & Conditions and to share my details with Augmont" sub="Augmont needs them to open your account."
            right={<Toggle label="Augmont consent" on={consent} onPress={() => {setConsent(!consent); setErrors({});}} />} />
          <Button variant="link" label="Read the Terms & Conditions" onPress={() => navigation.navigate('GoldInfo', {page: 'terms'})} />
          {errors.form ? <Text color="bad">{errors.form}</Text> : null}
          <Button label="Open account" loading={busy} onPress={submit} />
        </>
      )}
    </ScreenLayout>
  );
};

export const GoldInfoScreen = ({navigation, route}: ScreenProps<'GoldInfo'>) => {
  const {title, text} = AUGMONT_PAGES[route.params.page];
  return (
    <ScreenLayout title={title} onBack={() => navigation.goBack()}>
      {text ? <Text>{text}</Text> : <EmptyState text="This page is not ready yet." />}
    </ScreenLayout>
  );
};
