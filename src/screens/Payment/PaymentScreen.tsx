import React, {useState} from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {Button, Icon, ProgressBar, Text} from '../../components/atoms';
import {ChipRow, ListItem, OtpBoxes, PinPad, Row} from '../../components/molecules';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {BANKS} from '../../data/catalog';
import {pay} from '../../features/orders/thunks';
import {PayResult} from '../../features/orders/types';
import {selectCoins} from '../../features/rewards/selectors';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {colors, size, space} from '../../theme';
import {PayMethod} from '../../types/models';
import {fmt, inr} from '../../utils/format';
import {coinDiscount, silverPct} from '../../utils/rules';
import {messages} from '../../utils/validators';

type Step = 'choose' | 'pin' | 'otp' | 'bank' | 'processing' | 'result';

export const PaymentSheet = ({navigation, route}: ScreenProps<'Payment'>) => {
  const {request} = route.params;
  const dispatch = useAppDispatch();
  const toast = useToast();
  const coins = useAppSelector(selectCoins);
  const wallet = useAppSelector(s => s.wallet.bal);
  const kyc = useAppSelector(s => s.auth.kyc);
  const [step, setStep] = useState<Step>('choose');
  const [method, setMethod] = useState<PayMethod>('UPI');
  const [useCoins, setUseCoins] = useState(false);
  const [outcome, setOutcome] = useState('Success');
  const [code, setCode] = useState('');
  const [result, setResult] = useState<PayResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const topUp = request.kind === 'walletAdd';
  const discount = useCoins && !request.noCoins ? coinDiscount(request.amount, coins) : 0;
  const due = request.amount - discount;
  const methods: PayMethod[] = topUp ? ['UPI', 'Visa •• 4417', 'Netbanking'] : ['UPI', 'KAMALO Wallet', 'Visa •• 4417', 'Netbanking'];

  const run = async () => {
    setStep('processing');
    const res = await dispatch(pay({request, method, useCoins, outcome: outcome === 'Success' ? 'success' : 'failure'}));
    if (pay.fulfilled.match(res)) {setResult(res.payload); setError(null);} else {setResult(null); setError(res.error.message ?? 'Payment could not be completed');}
    setStep('result');
  };
  const start = () => {
    if (method === 'KAMALO Wallet' && wallet < due) {toast(messages.walletLow); return;}
    setCode('');
    setStep(method === 'Visa •• 4417' ? 'otp' : method === 'Netbanking' ? 'bank' : 'pin');
  };
  // Closing is blocked while a payment is running.
  const close = () => {if (step !== 'processing') {navigation.goBack();}};

  return (
    <SheetLayout onClose={close}>
      {step === 'choose' ? (
        <>
          <Text variant="h3">{request.title}</Text>
          <Text variant="big">{inr(due)}</Text>
          {request.coins ? <Text color="copperHi">You will earn {fmt(request.coins)} Coins</Text> : null}
          {!request.noCoins && !topUp && coinDiscount(request.amount, coins) > 0 ? (
            <ListItem icon="star" tone="amber" title="Use Coins" sub={`${inr(coinDiscount(request.amount, coins))} off · ${fmt(coinDiscount(request.amount, coins) * 100)} Coins`}
              toggle={useCoins} onPress={() => setUseCoins(!useCoins)} />
          ) : null}
          <Text variant="small" color="muted">Pay with</Text>
          {methods.map(m => {
            const locked = m === 'KAMALO Wallet' && kyc === 'none';
            return <ListItem key={m} icon={m === 'UPI' ? 'bolt' : m === 'KAMALO Wallet' ? 'wallet' : m === 'Netbanking' ? 'globe' : 'card'} title={m}
              sub={locked ? 'Activate with PAN first' : m === 'KAMALO Wallet' ? `Balance ${inr(wallet)}` : undefined}
              right={method === m ? <Icon name="check" color="good" /> : <View />} onPress={locked ? undefined : () => setMethod(m)} />;
          })}
          <Text variant="small" color="muted">Test outcome</Text>
          <ChipRow options={['Success', 'Failure']} value={outcome} onChange={setOutcome} />
          <Button label={`PAY ${inr(due)}`} onPress={start} />
          <Text variant="small" color="faint" center>Test mode · no real money moves</Text>
        </>
      ) : step === 'pin' ? (
        <>
          <Text variant="h3" center>{method === 'UPI' ? 'Enter UPI PIN' : 'Enter wallet PIN'}</Text>
          <PinPad length={method === 'UPI' ? 6 : 4} value={code} onChange={setCode} onSubmit={run} />
        </>
      ) : step === 'otp' ? (
        <>
          <Text variant="h3" center>Enter the card OTP</Text>
          <OtpBoxes value={code} onChange={v => {setCode(v); if (v.length === 6) {run();}}} />
        </>
      ) : step === 'bank' ? (
        <>
          <Text variant="h3">Choose your bank</Text>
          {BANKS.map(b => <ListItem key={b} icon="globe" tone="sky" title={b} onPress={run} />)}
        </>
      ) : step === 'processing' ? (
        <View style={styles.centre}>
          <ActivityIndicator size="large" color={colors.copperHi} />
          <Text variant="h3">Processing</Text>
          <Text color="muted">Contacting bank · Confirming · Adding Coins</Text>
        </View>
      ) : result?.ok ? (
        <View style={styles.centre}>
          <Icon name="check" color="good" size={size.coinXl} />
          <Text variant="h2" center>You earned {fmt(result.coins)} Coins</Text>
          <Text color="muted">{inr(result.amount)} paid</Text>
          <View style={styles.wide}>
            <ProgressBar pct={silverPct(coins)} />
            <Button label={request.kind === 'giftcard' ? 'View gift card' : 'View receipt'} onPress={() => navigation.replace('OrderDetails', {id: result.txId})} />
            <Button variant="ghost" label="See my journey" onPress={() => navigation.popTo('Tabs', {screen: 'Fincado'})} />
            <Button variant="link" label="Done" onPress={() => navigation.goBack()} />
          </View>
        </View>
      ) : (
        <View style={styles.centre}>
          <Icon name="close" color="bad" size={size.coinXl} />
          <Text variant="h2">Payment failed</Text>
          <Text color="muted" center>{error ?? 'Bank did not confirm the payment in time'}</Text>
          <View style={styles.wide}>
            {result ? <><Row label="Amount" value={inr(result.amount)} /><Row label="Reference" value={result.txId} /><Row label="Method" value={method} /></> : null}
            <Button label="Retry" onPress={() => {setOutcome('Success'); setStep('choose');}} />
            {result && method !== 'KAMALO Wallet'
              ? <Button variant="ghost" label="Track refund" onPress={() => navigation.replace('RefundStatus', {id: result.txId})} />
              : <Button variant="ghost" label="Close" onPress={() => navigation.goBack()} />}
          </View>
        </View>
      )}
    </SheetLayout>
  );
};
const styles = StyleSheet.create({centre: {alignItems: 'center', gap: space.md, paddingVertical: space.lg}, wide: {alignSelf: 'stretch', gap: space.sm}});
