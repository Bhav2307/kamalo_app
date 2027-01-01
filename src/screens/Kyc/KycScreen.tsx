import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Linking, StyleSheet, View} from 'react-native';
import {Button, Icon, ProgressBar, Text, Toggle} from '../../components/atoms';
import {Card, ChipRow, FormField, ListItem, OtpBoxes} from '../../components/molecules';
import {DateTimeField} from '../../components/organisms/DateTimePicker';
import {SelfieCapture} from '../../components/organisms/SelfieCapture';
import type {SelfiePhoto} from '../../components/organisms/SelfieCapture';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {DOB_START, GENDERS, LIMITS} from '../../data/catalog';
import {getFullKycFee, isKycFeeDue, sendAadhaarOtp, startDigilocker, startHyperkyc} from '../../features/auth/api';
import {digilockerTxn, hyperkycFinished, hyperkycTxn} from '../../features/auth/kycTxn';
import {confirmAadhaarOtp, confirmDigilocker, confirmHyperkyc, submitPan, submitSelfie} from '../../features/auth/thunks';
import type {FullKycFee} from '../../features/auth/types';
import {selectHasCard} from '../../features/card/selectors';
import {loadPrepaid} from '../../features/card/thunks';
import {notify} from '../../features/notifications/thunks';
import {resumePayments} from '../../features/orders/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {ApiError} from '../../services/apiClient';
import {openHyperKyc} from '../../services/hyperkyc';
import {size, space} from '../../theme';
import {fromIsoDate, inr, isoDate} from '../../utils/format';
import {isAadhaar, isDob, isEmail, isPan, messages} from '../../utils/validators';

/** `fee` is the one-time payment before full KYC, when the server asks for it. `verify`, `register` (the card registration it needs first) and `checking` are the HyperVerge check. `aadhaar` to `selfie` are the older steps, for a server without it. */
type Step = 'intro' | 'pan' | 'min' | 'fee' | 'verify' | 'register' | 'checking' | 'aadhaar' | 'number' | 'code' | 'waiting' | 'selfie' | 'done';

const RESEND_SECONDS = 30;

export const KycScreen = ({navigation}: ScreenProps<'Kyc'>) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const {kyc, status, userId, testMode, lang, email: savedEmail, gender: savedGender, dob: savedDob} = useAppSelector(s => s.auth);
  const [step, setStep] = useState<Step>(kyc === 'full' ? 'done' : kyc === 'min' ? 'min' : 'intro');
  const [pan, setPan] = useState('');
  const [dob, setDob] = useState<Date | null>(() => fromIsoDate(savedDob));
  /** Asked for only when the profile has none. */
  const [gender, setGender] = useState('');
  const [panConsent, setPanConsent] = useState(false);
  const [consent, setConsent] = useState(false);
  const [working, setWorking] = useState(false);
  /** Asked for only when the profile has none. */
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  /** Kept on this screen only, and cleared as soon as the code is accepted. */
  const [aadhaar, setAadhaar] = useState('');
  const [otp, setOtp] = useState('');
  const [otpTxn, setOtpTxn] = useState('');
  const [left, setLeft] = useState(0);
  /** Stops a second DigiLocker or HyperVerge call while one is running. A ref, because two events can arrive before a re-render. */
  const inFlight = useRef(false);
  /** The last check that was rejected. It is still asked about, but it must not stop the user from starting a new one. */
  const rejectedTxn = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The selfie cannot go on until the Aadhaar is verified again. */
  const [selfieBlocked, setSelfieBlocked] = useState(false);
  const busy = status === 'loading';
  const hasCard = useAppSelector(selectHasCard);
  const registered = useAppSelector(s => !!s.card.home?.registered);
  useEffect(() => {if (step === 'done') {dispatch(loadPrepaid());}}, [dispatch, step]);
  // The profile can become full while this screen is open, for example when HyperVerge tells the server later.
  useEffect(() => {if (kyc === 'full' && step !== 'done') {setError(null); setStep('done');}}, [kyc, step]);
  const [fee, setFee] = useState<FullKycFee | null>(null);
  /** The fee was taken, but the server has not confirmed it. It must not be paid again. */
  const feeConfirming = useAppSelector(s => !!s.orders.pending?.some(p => p.kycFee));
  const progress = {intro: 0, pan: 25, min: 50, fee: 55, verify: 60, register: 60, checking: 90, aadhaar: 60, number: 65, code: 75, waiting: 75, selfie: 90, done: 100}[step];

  const verifyPan = async () => {
    if (!isPan(pan)) {setError(messages.pan); return;}
    const born = dob ? isoDate(dob) : '';
    if (!isDob(born)) {setError(messages.dob); return;}
    if (!savedGender && !gender) {setError(messages.gender); return;}
    if (!panConsent) {setError(messages.consent); return;}
    const res = await dispatch(submitPan({pan, dob: born, ...(savedGender ? {} : {gender})}));
    if (submitPan.fulfilled.match(res)) {
      setStep('min'); setError(null);
      dispatch(notify({cat: 'payments', title: 'Minimum KYC done', body: 'Your KAMALO Wallet is active.', link: {screen: 'Wallet'}}));
    } else {setError(res.error.message ?? 'Could not check the PAN');}
  };
  const fullKycDone = useCallback(() => {
    setStep('done');
    dispatch(notify({cat: 'payments', title: 'Full KYC complete', body: 'Transfers and loans are unlocked, and card loads have no monthly limit.', link: {screen: 'Card'}}));
  }, [dispatch]);

  /** `quiet` is a check the user did not ask for: it says nothing unless there is an answer. `problem` is why the SDK stopped. */
  const askHyperkyc = useCallback(async (txnId: string, quiet: boolean, problem?: string) => {
    try {
      const result = await dispatch(confirmHyperkyc(txnId)).unwrap();
      if (result === 'approved') {setError(null); fullKycDone(); return;}
      // The user is done, but HyperVerge has not told the server yet. Asking them to start again would be wrong.
      const waiting = result === 'pending' && (await hyperkycFinished.load(userId)) === txnId;
      if (result === 'review' || waiting) {setError(null); setStep('checking'); return;}
      setStep('verify');
      if (result === 'rejected') {rejectedTxn.current = txnId; setError('We could not verify you. Try again.');} else if (!quiet) {setError(problem ?? 'Your verification is not finished. Start again when you are ready.');}
    } catch (e) {
      // The check may well have passed, so the user can ask again instead of repeating it.
      setStep(rejectedTxn.current === txnId ? 'verify' : 'checking');
      if (!quiet) {setError((e as Error).message);}
    }
  }, [dispatch, fullKycDone, userId]);
  /** Opens the step that comes next on the way to full KYC. The registration comes before the fee, so that nobody pays and is then stopped. */
  const openFullKyc = useCallback(async (): Promise<Step | null> => {
    try {
      const now = await getFullKycFee();
      let next: Step = 'verify';
      if (now?.due) {next = registered || (await dispatch(loadPrepaid()).unwrap()).registered ? 'fee' : 'register';}
      setFee(now); setError(null); setStep(next);
      return next;
    } catch (e) {setError((e as Error).message ?? messages.unknown); return null;}
  }, [dispatch, registered]);
  const continueFullKyc = async () => {
    if (inFlight.current) {return;}
    inFlight.current = true; setWorking(true);
    await openFullKyc();
    inFlight.current = false; setWorking(false);
  };
  /** Asks once more whether the fee is due, because it may have been paid since this screen was opened. */
  const payFee = async () => {
    if (inFlight.current) {return;}
    inFlight.current = true; setWorking(true); setError(null);
    try {
      const now = await getFullKycFee();
      setFee(now);
      if (now?.due) {
        navigation.navigate('Payment', {request: {kind: 'kycFee', title: 'Full KYC fee', brand: null, amount: now.amount, coins: 0, noCoins: true, server: {purpose: 'full_kyc'}}});
      } else {setStep('verify');}
    } catch (e) {setError((e as Error).message);}
    inFlight.current = false; setWorking(false);
  };
  const recheckFee = async () => {
    if (inFlight.current) {return;}
    inFlight.current = true; setWorking(true);
    await dispatch(resumePayments());
    await openFullKyc();
    inFlight.current = false; setWorking(false);
  };
  /** True when the server refused because of the fee. The fee step is then open, or the reason is shown. */
  const feeRefused = async (e: unknown): Promise<boolean> => {
    if (!isKycFeeDue(e)) {return false;}
    if ((await openFullKyc()) === 'verify') {setError((e as Error).message);}
    return true;
  };
  /** The server refused to start. The card registration may be missing, which the card's own answer shows. */
  const startRefused = async (e: unknown) => {
    if (await feeRefused(e)) {return;}
    if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429) {
      const card = await dispatch(loadPrepaid());
      if (loadPrepaid.fulfilled.match(card) && !card.payload.registered) {setStep('register'); return;}
      if ((e.data as {field?: unknown} | null | undefined)?.field === 'email' && !savedEmail) {setEmailError(e.message); return;}
    }
    setError((e as Error).message);
  };
  const openVerification = async () => {
    if (!consent) {setError(messages.consent); return;}
    // An empty one is left to the server, because the older steps do not need it.
    const typed = savedEmail ? '' : email.trim();
    if (typed && !isEmail(typed)) {setEmailError(messages.email); return;}
    if (inFlight.current) {return;}
    inFlight.current = true; setWorking(true); setError(null); setEmailError(null);
    try {
      const session = await startHyperkyc(typed || undefined);
      if (session) {
        await hyperkycTxn.save(userId, session.transactionId);
        const closed = await openHyperKyc(session, lang);
        if (closed.finished) {await hyperkycFinished.save(userId, session.transactionId);}
        await askHyperkyc(session.transactionId, false, closed.problem);
      } else {setStep('aadhaar');}
    } catch (e) {await startRefused(e);}
    inFlight.current = false; setWorking(false);
  };
  const recheckHyperkyc = useCallback(async (quiet: boolean) => {
    if (inFlight.current) {return;}
    inFlight.current = true;
    const txnId = await hyperkycTxn.load(userId);
    if (txnId) {
      setWorking(true);
      if (!quiet) {setError(null);}
      await askHyperkyc(txnId, quiet);
      setWorking(false);
    }
    inFlight.current = false;
  }, [askHyperkyc, userId]);
  // Picks up a check that was going on when the user left or the app was closed.
  useEffect(() => {if (kyc === 'min' && step === 'min') {recheckHyperkyc(true);}}, [kyc, step, recheckHyperkyc]);
  // Android may report the HyperVerge screens as closed too early, so the server is asked again when the user is really back.
  useEffect(() => {
    if (step !== 'verify' && step !== 'checking') {return;}
    const sub = AppState.addEventListener('change', state => {if (state === 'active') {recheckHyperkyc(true);}});
    return () => sub.remove();
  }, [step, recheckHyperkyc]);

  // Back from the registration form. The server is asked too, because the form may not have heard its answer.
  useEffect(() => {
    if (step !== 'register') {return;}
    if (registered) {openFullKyc(); return;}
    return navigation.addListener('focus', () => {dispatch(loadPrepaid());});
  }, [dispatch, navigation, openFullKyc, registered, step]);
  // Back from the payment.
  useEffect(() => {
    if (step !== 'fee') {return;}
    return navigation.addListener('focus', () => {openFullKyc();});
  }, [navigation, openFullKyc, step]);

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
    } catch (e) {if (!(await feeRefused(e))) {setError((e as Error).message);}}
    inFlight.current = false; setWorking(false);
  };

  useEffect(() => {
    if (!left) {return;}
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  const chooseOtp = () => {
    if (!consent) {setError(messages.consent); return;}
    setError(null); setStep('number');
  };
  const requestCode = async () => {
    if (!isAadhaar(aadhaar)) {setError(messages.aadhaar); return;}
    if (inFlight.current) {return;}
    inFlight.current = true; setWorking(true); setError(null);
    try {
      setOtpTxn(await sendAadhaarOtp(aadhaar));
      setOtp(''); setLeft(RESEND_SECONDS); setStep('code');
    } catch (e) {if (!(await feeRefused(e))) {setError((e as Error).message);}}
    inFlight.current = false; setWorking(false);
  };
  const checkCode = async () => {
    if (inFlight.current) {return;}
    inFlight.current = true; setWorking(true); setError(null);
    try {
      const level = await dispatch(confirmAadhaarOtp({txnId: otpTxn, otp})).unwrap();
      setAadhaar('');
      if (level === 'full') {fullKycDone();} else {setStep('selfie');}
    } catch (e) {setError((e as Error).message);}
    setOtp('');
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

  const backToAadhaar = () => {setSelfieBlocked(false); setOtp(''); setStep('aadhaar');};
  const selfie = async (photo: SelfiePhoto) => {
    setError(null);
    const res = await dispatch(submitSelfie(photo.uri));
    if (submitSelfie.fulfilled.match(res)) {fullKycDone(); return;}
    setError(res.payload?.message ?? 'Selfie check failed');
    if (res.payload?.next === 'restart') {backToAadhaar();}
    if (res.payload?.next === 'aadhaar') {setSelfieBlocked(true);}
  };

  return (
    <ScreenLayout title={t('KYC')} onBack={() => navigation.goBack()}>
      <ProgressBar pct={progress} />
      {error ? <Text color="bad">{error}</Text> : null}
      {step === 'intro' ? (
        <>
          <Card><ListItem icon="wallet" tone="violet" title="Minimum KYC" sub={`PAN · Prepaid card · Wallet up to ${inr(LIMITS.walletMonthly)} a month`} /><ListItem icon="shield" tone="good" title="Full KYC" sub="Aadhaar and selfie · Transfers, loans, no monthly limit" /></Card>
          <Button label="Start with PAN" onPress={() => setStep('pan')} />
          <Button variant="link" label="Maybe later" onPress={() => navigation.goBack()} />
        </>
      ) : step === 'pan' ? (
        <>
          <FormField label="PAN" autoCapitalize="characters" maxLength={10} value={pan} onChangeText={v => {setPan(v.toUpperCase()); setError(null);}} />
          <DateTimeField label="Date of birth" placeholder="Choose your date of birth" value={dob} onChange={d => {setDob(d); setError(null);}} maximumDate={new Date()} initialDate={DOB_START} startView="year" />
          {savedGender ? null : <><Text variant="small" color="muted">Gender</Text><ChipRow scroll={false} options={GENDERS} value={gender} onChange={v => {setGender(v); setError(null);}} /></>}
          <ListItem title="I give consent to verify my PAN" right={<Toggle label="PAN consent" on={panConsent} onPress={() => {setPanConsent(!panConsent); setError(null);}} />} />
          <Button label="Verify PAN" loading={busy} onPress={verifyPan} />
        </>
      ) : step === 'min' ? (
        <>
          <Card><Text variant="h3" color="good">Minimum KYC done</Text><Text color="muted">Your wallet is active.</Text></Card>
          <Button label="Upgrade to full KYC" loading={working} onPress={continueFullKyc} />
          <Button variant="ghost" label="Open wallet" onPress={() => navigation.replace('Wallet')} />
        </>
      ) : step === 'fee' ? (
        feeConfirming ? (
          <>
            <Card><Text variant="h3">We are confirming your payment</Text><Text color="muted">Please do not pay again. This can take a few minutes.</Text></Card>
            <Button label="Check again" loading={working} onPress={recheckFee} />
          </>
        ) : (
          <>
            <Card>
              <Text variant="h3">One-time fee for full KYC</Text>
              <Text variant="big">{inr(fee?.amount ?? 0)}</Text>
              <Text color="muted">You pay this once. If the check fails, you can try again without paying again.</Text>
              <Text color="muted">The fee is not refunded automatically and earns no Coins.</Text>
            </Card>
            <Button label={`Pay ${inr(fee?.amount ?? 0)}`} loading={working} onPress={payFee} />
            <Button variant="link" label="Maybe later" onPress={() => navigation.goBack()} />
          </>
        )
      ) : step === 'verify' ? (
        <>
          <Card><Text variant="h3">Verify your Aadhaar and take a selfie</Text><Text color="muted">Our partner HyperVerge does this check. Keep your Aadhaar and the mobile number linked to it ready.</Text></Card>
          <ListItem title="I give consent to verify my Aadhaar" right={<Toggle label="Consent" on={consent} onPress={() => {setConsent(!consent); setError(null);}} />} />
          {savedEmail ? null : <FormField label="Email" keyboardType="email-address" autoCapitalize="none" editable={!working} value={email} error={emailError} onChangeText={v => {setEmail(v); setEmailError(null);}} />}
          <Button label="Start verification" loading={working} onPress={openVerification} />
        </>
      ) : step === 'register' ? (
        <>
          <Card><Text variant="h3">Register for the card first</Text><Text color="muted">Full KYC needs your card registration. Fill in the form, then come back here to continue.</Text></Card>
          {registered ? <Button label="Continue" loading={working} onPress={continueFullKyc} /> : <Button label="Register for the card" onPress={() => navigation.navigate('CardRegister')} />}
          <Button variant="link" label="Maybe later" onPress={() => navigation.goBack()} />
        </>
      ) : step === 'checking' ? (
        <>
          <Card><Text variant="h3">We are checking your details</Text><Text color="muted">This can take some time. You can leave this screen and come back later.</Text></Card>
          <Button label="Check again" loading={working} onPress={() => recheckHyperkyc(false)} />
          <Button variant="ghost" label="Open wallet" onPress={() => navigation.replace('Wallet')} />
        </>
      ) : step === 'aadhaar' ? (
        <>
          <Text color="muted">Use DigiLocker, which opens in your browser, or a code sent to the mobile number linked to your Aadhaar.</Text>
          <ListItem title="I give consent to verify my Aadhaar" right={<Toggle label="Consent" on={consent} onPress={() => {setConsent(!consent); setError(null);}} />} />
          <Button label="Verify with DigiLocker" loading={working} onPress={openDigilocker} />
          <Button variant="ghost" label="Use Aadhaar OTP" disabled={working} onPress={chooseOtp} />
        </>
      ) : step === 'number' ? (
        <>
          <FormField label="Aadhaar number" keyboardType="number-pad" maxLength={12} autoComplete="off" editable={!working} value={aadhaar} onChangeText={v => {setAadhaar(v.replace(/\D/g, '')); setError(null);}} />
          <Text variant="small" color="muted">We do not save your Aadhaar number on this phone.</Text>
          <Button label="Send code" loading={working} onPress={requestCode} />
          <Button variant="link" label="Use DigiLocker instead" disabled={working} onPress={() => {setAadhaar(''); setError(null); setStep('aadhaar');}} />
        </>
      ) : step === 'code' ? (
        <>
          <Text color="muted">Enter the 6-digit code sent to the mobile number linked to your Aadhaar.</Text>
          <OtpBoxes value={otp} onChange={v => {if (!working) {setOtp(v); setError(null);}}} invalid={!!error} />
          <Button label="Verify code" disabled={otp.length !== 6} loading={working} onPress={checkCode} />
          {left ? <Text color="muted" center>Resend code in {left} s</Text> : <Button variant="link" label="Resend code" disabled={working} onPress={requestCode} />}
          <Button variant="link" label="Use DigiLocker instead" disabled={working} onPress={() => {setAadhaar(''); setOtp(''); setError(null); setStep('aadhaar');}} />
        </>
      ) : step === 'waiting' ? (
        <>
          <Card><Text variant="h3">Finish in DigiLocker</Text><Text color="muted">When you are done in the browser, come back and tap the button below.</Text></Card>
          <Button label="I've finished" loading={working} onPress={() => checkDigilocker(false)} />
          <Button variant="link" label="Start again" onPress={() => {setStep('aadhaar'); setError(null);}} />
        </>
      ) : step === 'selfie' ? (
        selfieBlocked ? <Button label="Verify Aadhaar again" onPress={() => {setError(null); backToAadhaar();}} />
          : <SelfieCapture busy={busy} note={testMode ? 'Test mode: your photo is not checked.' : undefined} onSubmit={selfie} onRetake={() => setError(null)} />
      ) : (
        <>
          <View style={styles.centre}><Icon name="check" color="good" size={size.coinXl} /><Text variant="h2">Full KYC complete</Text></View>
          <Button label={hasCard ? 'Open my card' : 'Get my card'} onPress={() => navigation.replace('Card')} />
          <Button variant="ghost" label="Open wallet" onPress={() => navigation.replace('Wallet')} />
        </>
      )}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  centre: {alignItems: 'center', gap: space.md},
});
