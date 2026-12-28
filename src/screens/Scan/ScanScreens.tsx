import React, {useEffect, useRef, useState} from 'react';
import {Linking, PermissionsAndroid, Platform, StyleSheet, View} from 'react-native';
import {Camera, CameraType} from 'react-native-camera-kit';
import {Badge, Button, Text} from '../../components/atoms';
import {Card, ChipRow, FormField, ListItem, Section} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {useAppSelector, useToast} from '../../hooks';
import {selectTestTools} from '../../features/auth/selectors';
import type {ScreenProps} from '../../navigation/types';
import {Payee, recentPayees, resolveQr, resolveVpa} from '../../features/upi/api';
import {colors, radius, size, space} from '../../theme';
import {copy} from '../../utils/clipboard';
import {fmt, inr} from '../../utils/format';
import {APP_SETTINGS} from '../../data/catalog';
import {env} from '../../services/env';
import {isMerchant, parseUpiQr, upiCoins} from '../../utils/rules';
import {isMobile, isUpiId, messages, upiAmountError} from '../../utils/validators';

/** What the server said about a payee. Without its word nothing is called verified. */
const checked = (p: Payee) => ({...(p.verified === undefined ? {} : {verified: p.verified}), ...(p.is_merchant === undefined ? {} : {merchant: p.is_merchant})});
const SAMPLES = {
  shop: 'upi://pay?pa=sharmakirana@upi&pn=Sharma%20Kirana%20Store&mc=5411',
  bill: 'upi://pay?pa=uppcl@upi&pn=UPPCL%20Power&am=1240&mc=4900&tn=Bill',
};

export const ScannerScreen = ({navigation}: ScreenProps<'Scanner'>) => {
  const [granted, setGranted] = useState<boolean | null>(null);
  const testTools = useAppSelector(selectTestTools);
  const [torch, setTorch] = useState(false);
  const handled = useRef(false);
  const ask = async () => {
    if (Platform.OS !== 'android') {setGranted(true); return;}
    const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
    setGranted(res === PermissionsAndroid.RESULTS.GRANTED);
  };
  useEffect(() => {ask();}, []);
  useEffect(() => navigation.addListener('focus', () => {handled.current = false;}), [navigation]);
  const read = async (text: string) => {
    if (handled.current) {return;}
    handled.current = true;
    // The server reads the code first. If it cannot, the app reads it itself.
    const payee = await resolveQr(text);
    const upi = payee ? {pa: payee.pa, pn: payee.pn || payee.pa, ...(payee.amount_locked && payee.amount ? {am: payee.amount} : {}), ...(payee.note ? {tn: payee.note} : {}), ...(payee.mc ? {mc: payee.mc} : {}), ...checked(payee)} : parseUpiQr(text);
    if (upi) {navigation.navigate('UpiPay', payee ? upi : {...upi, verified: env.useMock});} else {navigation.navigate('QrResult', {text});}
  };
  return (
    <ScreenLayout title="Scan & Pay" onBack={() => navigation.goBack()}>
      {granted ? (
        <View style={styles.frame}>
          <Camera style={styles.camera} cameraType={CameraType.Back} scanBarcode torchMode={torch ? 'on' : 'off'} onReadCode={(e: {nativeEvent: {codeStringValue: string}}) => read(e.nativeEvent.codeStringValue)} />
        </View>
      ) : granted === false ? (
        <Card><Text color="muted">Camera permission is off. Allow camera access for KAMALO, then try again.</Text><Button label="Try again" onPress={ask} /></Card>
      ) : null}
      <Text variant="small" color="muted" center>Works with any UPI QR · BHIM · GPay · PhonePe · Paytm</Text>
      {granted ? <Button variant="ghost" label={torch ? 'Torch off' : 'Torch'} onPress={() => setTorch(!torch)} /> : null}
      <Button label="Enter UPI ID" onPress={() => navigation.navigate('ManualUpi')} />
      {testTools ? <><Button variant="ghost" label="Sample shop QR" onPress={() => read(SAMPLES.shop)} /><Button variant="ghost" label="Sample bill QR" onPress={() => read(SAMPLES.bill)} /></> : null}
    </ScreenLayout>
  );
};

export const QrResultScreen = ({navigation, route}: ScreenProps<'QrResult'>) => {
  const toast = useToast();
  const {text} = route.params;
  const link = /^https?:\/\//i.test(text);
  return (
    <ScreenLayout title={link ? 'Link QR' : 'QR text'} onBack={() => navigation.goBack()}>
      <Card><Text>{text}</Text><Text variant="small" color="muted">This is not a UPI payment code.</Text></Card>
      <Button variant="ghost" label="Copy" onPress={() => {copy(text); toast('Copied');}} />
      {link ? <Button variant="ghost" label="Open link" onPress={() => Linking.openURL(text)} /> : null}
      <Button label="Scan again" onPress={() => navigation.goBack()} />
    </ScreenLayout>
  );
};

export const ManualUpiScreen = ({navigation}: ScreenProps<'ManualUpi'>) => {
  const local: {pa: string; pn: string; mc?: string}[] = useAppSelector(s => s.orders.items).filter(x => x.kind === 'merchant').slice(0, 4).map(r => ({pa: 'recent@upi', pn: r.title}));
  const [server, setServer] = useState<{pa: string; pn: string; mc?: string}[]>([]);
  const [id, setId] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {recentPayees().then(r => setServer(r.slice(0, 4)));}, []);
  const recent = server.length || !env.useMock ? server : local; // the demo's own list has no real UPI IDs
  const go = async () => {
    const v = id.trim();
    if (!isUpiId(v) && !isMobile(v)) {setError(messages.upi); return;}
    // The server checks the ID and gives the payee's name. If it cannot, the app uses what was typed.
    const payee = await resolveVpa(v);
    if (payee) {navigation.navigate('UpiPay', {pa: payee.pa, pn: payee.pn || payee.pa, ...(payee.mc ? {mc: payee.mc} : {}), ...checked(payee)}); return;}
    navigation.navigate('UpiPay', {...(isUpiId(v) ? {pa: v, pn: v.split('@')[0]} : {pa: `${v}@upi`, pn: v}), verified: env.useMock});
  };
  return (
    <ScreenLayout title="Pay by UPI ID" onBack={() => navigation.goBack()}>
      <FormField label="UPI ID or mobile number" autoCapitalize="none" value={id} error={error} onChangeText={v => {setId(v); setError(null);}} />
      <Button label="Verify and continue" onPress={go} />
      {recent.length ? <Section title="Recent payees"><Card>{recent.map(r => <ListItem key={`${r.pa}${r.pn}`} icon="store" title={r.pn} onPress={() => navigation.navigate('UpiPay', {pa: r.pa, pn: r.pn, ...(r.mc ? {mc: r.mc} : {})})} />)}</Card></Section> : null}
    </ScreenLayout>
  );
};

export const UpiPayScreen = ({navigation, route}: ScreenProps<'UpiPay'>) => {
  const {pa, pn, am, tn, mc, verified} = route.params;
  const [amount, setAmount] = useState(am ? String(am) : '');
  const [note, setNote] = useState(tn ?? '');
  const [error, setError] = useState<string | null>(null);
  const merchant = route.params.merchant ?? isMerchant(pn, mc);
  const value = Math.round(Number(amount) || 0);
  return (
    <ScreenLayout title="Pay" onBack={() => navigation.goBack()}>
      <Card><Text variant="h3">{pn}</Text><Text color="muted">{pa}</Text>{verified === undefined ? null : <Badge label={!verified ? 'Not verified' : merchant ? 'Verified merchant' : 'Verified UPI ID'} tone={verified ? 'good' : 'warn'} />}</Card>
      <FormField label="Amount" keyboardType="decimal-pad" editable={!am} value={amount} error={error} onChangeText={v => {setAmount(v.replace(/[^\d.]/g, '')); setError(null);}} />
      {am ? null : <ChipRow options={APP_SETTINGS.quickAmounts.scan.map(a => `₹${a}`)} value={`₹${amount}`} onChange={v => {setAmount(v.slice(1)); setError(null);}} />}
      <Text color="copperHi">You will earn {fmt(upiCoins(value, merchant))} Coins</Text>
      <FormField label="Note" maxLength={50} value={note} onChangeText={setNote} />
      <Button label={value ? `PAY ${inr(value)}` : 'PAY'} onPress={() => {
        const e = upiAmountError(Number(amount));
        if (e) {setError(e); return;}
        navigation.navigate('Payment', {request: {kind: 'merchant', title: pn, brand: null, amount: value, coins: upiCoins(value, merchant), noCoins: !merchant, payee: {pa, pn, mc}, server: {purpose: 'upi', pa, pn, amount: value, ...(mc ? {mc} : {}), ...(note.trim() ? {note: note.trim()} : {})}}});
      }} />
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  frame: {height: size.qrFrame, borderRadius: radius.lg, overflow: 'hidden', borderWidth: size.border, borderColor: colors.copper, marginHorizontal: space.lg},
  camera: {flex: 1},
});
