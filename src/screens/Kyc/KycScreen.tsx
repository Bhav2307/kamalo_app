import React, {useState} from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {Button, Icon, ProgressBar, Text, Toggle} from '../../components/atoms';
import {Card, FormField, ListItem, OtpBoxes} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {LIMITS} from '../../data/catalog';
import {aadhaarOtp, aadhaarVerify} from '../../features/auth/api';
import {submitPan, submitSelfie} from '../../features/auth/thunks';
import {notify} from '../../features/notifications/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {colors, size, space} from '../../theme';
import {inr} from '../../utils/format';
import {demoValue} from '../../utils/demo';
import {isAadhaar, isDob, isPan, messages} from '../../utils/validators';

type Step = 'intro' | 'pan' | 'min' | 'aadhaar' | 'otp' | 'selfie' | 'done';

export const KycScreen = ({navigation}: ScreenProps<'Kyc'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const {kyc, status} = useAppSelector(s => s.auth);
  const [step, setStep] = useState<Step>(kyc === 'full' ? 'done' : kyc === 'min' ? 'min' : 'intro');
  const [pan, setPan] = useState('');
  const [dob, setDob] = useState(demoValue('1990-01-15'));
  const [aadhaar, setAadhaar] = useState('');
  const [consent, setConsent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const busy = status === 'loading';
  const progress = {intro: 0, pan: 25, min: 50, aadhaar: 60, otp: 75, selfie: 90, done: 100}[step];

  const verifyPan = async () => {
    if (!isPan(pan)) {setError(messages.pan); return;}
    if (!isDob(dob)) {setError(messages.dob); return;}
    const res = await dispatch(submitPan({pan, dob}));
    if (submitPan.fulfilled.match(res)) {
      setStep('min'); setError(null);
      dispatch(notify({cat: 'payments', title: 'Minimum KYC done', body: 'Your KAMALO Wallet is active.', link: {screen: 'Wallet'}}));
    } else {setError(res.error.message ?? 'Could not check the PAN');}
  };
  const sendOtp = async () => {
    if (!isAadhaar(aadhaar)) {setError(messages.aadhaar); return;}
    if (!consent) {setError(messages.consent); return;}
    try {await aadhaarOtp(aadhaar.replace(/\s/g, '')); setStep('otp'); setError(null);} catch (e) {setError((e as Error).message);}
  };
  const checkOtp = async (v: string) => {
    try {await aadhaarVerify(v); setStep('selfie'); setError(null);} catch (e) {setError((e as Error).message); setCode('');}
  };
  const selfie = async () => {
    const res = await dispatch(submitSelfie());
    if (submitSelfie.fulfilled.match(res)) {
      setStep('done');
      dispatch(notify({cat: 'payments', title: 'Full KYC complete', body: 'Card, transfers and loans are unlocked.', link: {screen: 'Card'}}));
    } else {setError(res.error.message ?? 'Selfie check failed');}
  };

  return (
    <ScreenLayout title={t('KYC')} onBack={() => navigation.goBack()}>
      <ProgressBar pct={progress} tone="good" />
      {error ? <Text color="bad">{error}</Text> : null}
      {step === 'intro' ? (
        <>
          <Card><ListItem icon="wallet" tone="violet" title="Minimum KYC" sub={`PAN · Wallet up to ${inr(LIMITS.walletMonthly)} a month`} /><ListItem icon="shield" tone="good" title="Full KYC" sub="Aadhaar and selfie · Card, transfers, loans" /></Card>
          <Button label="Start with PAN" onPress={() => setStep('pan')} />
          <Button variant="link" label="Maybe later" onPress={() => navigation.goBack()} />
        </>
      ) : step === 'pan' ? (
        <>
          <FormField label="PAN" autoCapitalize="characters" maxLength={10} value={pan} onChangeText={v => {setPan(v.toUpperCase()); setError(null);}} />
          <FormField label="Date of birth (YYYY-MM-DD)" value={dob} onChangeText={setDob} />
          <Button label="Verify PAN" loading={busy} onPress={verifyPan} />
        </>
      ) : step === 'min' ? (
        <>
          <Card><Text variant="h3" color="good">Minimum KYC done</Text><Text color="muted">Your wallet is active.</Text></Card>
          <Button label="Upgrade to full KYC" onPress={() => setStep('aadhaar')} />
          <Button variant="ghost" label="Open wallet" onPress={() => navigation.replace('Wallet')} />
        </>
      ) : step === 'aadhaar' ? (
        <>
          <FormField label="Aadhaar number" keyboardType="number-pad" maxLength={14} value={aadhaar}
            onChangeText={v => {setAadhaar(v.replace(/\D/g, '').slice(0, 12).replace(/(\d{4})(?=\d)/g, '$1 ')); setError(null);}} />
          <ListItem title="I give consent to verify my Aadhaar" right={<Toggle label="Consent" on={consent} onPress={() => setConsent(!consent)} />} />
          <Button label="Send OTP" onPress={sendOtp} />
        </>
      ) : step === 'otp' ? (
        <>
          <Text color="muted">Enter the Aadhaar OTP</Text>
          <OtpBoxes value={code} onChange={v => {setCode(v); if (v.length === 6) {checkOtp(v);}}} />
        </>
      ) : step === 'selfie' ? (
        <View style={styles.centre}>
          <View style={styles.face}>{busy ? <ActivityIndicator size="large" color={colors.copperHi} /> : <Icon name="user" color="muted" size={size.coinXl} />}</View>
          <Text color="muted" center>This check is simulated. The camera is not used.</Text>
          <Button label="Start selfie check" loading={busy} onPress={selfie} />
        </View>
      ) : (
        <>
          <View style={styles.centre}><Icon name="check" color="good" size={size.coinXl} /><Text variant="h2">Full KYC complete</Text></View>
          <Button label="Get my card" onPress={() => navigation.replace('Card')} />
          <Button variant="ghost" label="Open wallet" onPress={() => navigation.replace('Wallet')} />
        </>
      )}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  centre: {alignItems: 'center', gap: space.md},
  face: {width: size.qrFrame, height: size.qrFrame, borderRadius: size.qrFrame / 2, borderWidth: size.border * 2, borderColor: colors.copper, alignItems: 'center', justifyContent: 'center'},
});
