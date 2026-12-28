import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, AppState, Linking, StyleSheet, View} from 'react-native';
import {Button, Icon, ProgressBar, Text, Toggle} from '../../components/atoms';
import {Card, FormField, ListItem} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {LIMITS} from '../../data/catalog';
import {startDigilocker} from '../../features/auth/api';
import {digilockerTxn} from '../../features/auth/digilockerTxn';
import {confirmDigilocker, submitPan, submitSelfie} from '../../features/auth/thunks';
import {notify} from '../../features/notifications/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {colors, size, space} from '../../theme';
import {inr} from '../../utils/format';
import {isDob, isPan, messages} from '../../utils/validators';

type Step = 'intro' | 'pan' | 'min' | 'aadhaar' | 'waiting' | 'selfie' | 'done';

export const KycScreen = ({navigation}: ScreenProps<'Kyc'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const {kyc, status, userId} = useAppSelector(s => s.auth);
  const [step, setStep] = useState<Step>(kyc === 'full' ? 'done' : kyc === 'min' ? 'min' : 'intro');
  const [pan, setPan] = useState('');
  const [dob, setDob] = useState('');
  const [panConsent, setPanConsent] = useState(false);
  const [consent, setConsent] = useState(false);
  const [working, setWorking] = useState(false);
  /** Stops a second DigiLocker call while one is running. A ref, because two events can arrive before a re-render. */
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const busy = status === 'loading';
  const progress = {intro: 0, pan: 25, min: 50, aadhaar: 60, waiting: 75, selfie: 90, done: 100}[step];

  const verifyPan = async () => {
    if (!isPan(pan)) {setError(messages.pan); return;}
    if (!isDob(dob)) {setError(messages.dob); return;}
    if (!panConsent) {setError(messages.consent); return;}
    const res = await dispatch(submitPan({pan, dob}));
    if (submitPan.fulfilled.match(res)) {
      setStep('min'); setError(null);
      dispatch(notify({cat: 'payments', title: 'Minimum KYC done', body: 'Your KAMALO Wallet is active.', link: {screen: 'Wallet'}}));
    } else {setError(res.error.message ?? 'Could not check the PAN');}
  };
  const fullKycDone = useCallback(() => {
    setStep('done');
    dispatch(notify({cat: 'payments', title: 'Full KYC complete', body: 'Card, transfers and loans are unlocked.', link: {screen: 'Card'}}));
  }, [dispatch]);

  const openDigilocker = async () => {
    if (!consent) {setError(messages.consent); return;}
    if (inFlight.current) {return;}
    inFlight.current = true; setWorking(true); setError(null);
    try {
      const {url, txn_id} = await startDigilocker();
      if (!url?.startsWith('https://') || !txn_id) {throw new Error('DigiLocker is not available right now. Try again.');}
      await digilockerTxn.save(userId, txn_id);
      await Linking.openURL(url);
      setStep('waiting');
    } catch (e) {setError((e as Error).message);}
    inFlight.current = false; setWorking(false);
  };

  /** `quiet` is the automatic check on coming back: the user may not have finished, so a failure is not shown. */
  const checkDigilocker = useCallback(async (quiet: boolean) => {
    if (inFlight.current) {return;}
    inFlight.current = true; setWorking(true); setError(null);
    try {
      const txnId = await digilockerTxn.load(userId);
      if (!txnId) {setStep('aadhaar'); throw new Error('Start the DigiLocker step again.');}
      const level = await dispatch(confirmDigilocker(txnId)).unwrap();
      if (level === 'full') {fullKycDone();} else {setStep('selfie');}
    } catch (e) {
      if (!quiet) {setError((e as Error).message);}
    }
    inFlight.current = false; setWorking(false);
  }, [dispatch, fullKycDone, userId]);

  // Reopens the waiting step if the user left, or the app was closed, before verifying.
  useEffect(() => {
    if (kyc !== 'min') {return;}
    digilockerTxn.load(userId).then(txnId => {if (txnId) {setStep(s => (s === 'min' ? 'waiting' : s));}});
  }, [kyc, userId]);
  useEffect(() => {
    if (step !== 'waiting') {return;}
    const sub = AppState.addEventListener('change', state => {if (state === 'active') {checkDigilocker(true);}});
    return () => sub.remove();
  }, [step, checkDigilocker]);

  const selfie = async () => {
    const res = await dispatch(submitSelfie());
    if (submitSelfie.fulfilled.match(res)) {
      fullKycDone();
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
          <ListItem title="I give consent to verify my PAN" right={<Toggle label="PAN consent" on={panConsent} onPress={() => {setPanConsent(!panConsent); setError(null);}} />} />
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
          <Text color="muted">DigiLocker opens in your browser. Sign in, allow access to your Aadhaar, then come back to KAMALO.</Text>
          <ListItem title="I give consent to verify my Aadhaar" right={<Toggle label="Consent" on={consent} onPress={() => {setConsent(!consent); setError(null);}} />} />
          <Button label="Verify with DigiLocker" loading={working} onPress={openDigilocker} />
        </>
      ) : step === 'waiting' ? (
        <>
          <Card><Text variant="h3">Finish in DigiLocker</Text><Text color="muted">When you are done in the browser, come back and tap the button below.</Text></Card>
          <Button label="I've finished" loading={working} onPress={() => checkDigilocker(false)} />
          <Button variant="link" label="Start again" onPress={() => {setStep('aadhaar'); setError(null);}} />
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
