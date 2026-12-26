import React, {useState} from 'react';
import {View} from 'react-native';
import {Button, Chip, Text} from '../../components/atoms';
import {Band, Card, ChipRow, EmptyState, FormField, ListItem, PinPad, Section} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {PEOPLE} from '../../data/catalog';
import {selectWallet} from '../../features/wallet/selectors';
import {walletActions} from '../../features/wallet/slice';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {fmtDateTime, inr} from '../../utils/format';
import {addMoneyError, sendMoneyError} from '../../utils/validators';

export const WalletScreen = ({navigation}: ScreenProps<'Wallet'>) => {
  const t = useT();
  const kyc = useAppSelector(s => s.auth.kyc);
  const wallet = useAppSelector(selectWallet);
  return (
    <ScreenLayout title={`KAMALO ${t('Wallet')}`} onBack={() => navigation.goBack()}>
      {kyc === 'none' ? (
        <>
          <Band g="teal" eyebrow="KAMALO PPI Wallet" title="Spend → Save → Earn Coins" text="Pay at stores and online from one balance and earn Coins on every spend." />
          <Card>
            <ListItem icon="bolt" tone="amber" title="One-tap payments" sub="No UPI PIN for small payments" />
            <ListItem icon="star" tone="pink" title="Extra Coins" sub="Bonus Coins on wallet payments" />
            <ListItem icon="shield" tone="teal" title="Safe and regulated" sub="Issued with an RBI-authorised partner" />
          </Card>
          <Button label="Activate with PAN" onPress={() => navigation.navigate('Kyc')} />
        </>
      ) : (
        <>
          <Band g="violet" eyebrow="Wallet balance" title={inr(wallet.bal)} text={`Limit ${kyc === 'full' ? '₹2,00,000' : '₹10,000 a month'}`} />
          <Button label="Add money" icon="plus" onPress={() => navigation.navigate('AddMoney')} />
          <Button variant="ghost" label="Send" icon="send" onPress={() => navigation.navigate(kyc === 'full' ? 'SendMoney' : 'Kyc')} />
          <Button variant="ghost" label="Scan & pay" icon="scan" onPress={() => navigation.navigate('Scanner')} />
          <Section title="Passbook">
            {wallet.txns.length ? <Card>{wallet.txns.map(x => (
              <ListItem key={x.id} icon={x.amt > 0 ? 'plus' : 'send'} tone={x.amt > 0 ? 'good' : 'rose'} title={x.title} sub={fmtDateTime(x.ts)}
                right={<Text variant="bodyBold" color={x.amt > 0 ? 'good' : 'text'}>{x.amt > 0 ? '+' : ''}{inr(x.amt)}</Text>} />
            ))}</Card> : <EmptyState text="No wallet entries yet." />}
          </Section>
        </>
      )}
    </ScreenLayout>
  );
};

export const AddMoneySheet = ({navigation}: ScreenProps<'AddMoney'>) => {
  const kyc = useAppSelector(s => s.auth.kyc);
  const [amount, setAmount] = useState('1000');
  const [error, setError] = useState<string | null>(null);
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">Add money</Text>
      <FormField label="Amount" keyboardType="number-pad" value={amount} error={error} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setError(null);}} />
      <ChipRow options={['+500', '+1000', '+2000', '+5000']} value={`+${amount}`} onChange={v => setAmount(v.slice(1))} />
      <Button label="Proceed" onPress={() => {
        const e = addMoneyError(Number(amount), kyc);
        if (e) {setError(e); return;}
        navigation.replace('Payment', {request: {kind: 'walletAdd', title: 'Add money to wallet', brand: null, amount: Number(amount), coins: 0, noCoins: true}});
      }} />
    </SheetLayout>
  );
};

export const SendMoneySheet = ({navigation}: ScreenProps<'SendMoney'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const balance = useAppSelector(s => s.wallet.bal);
  const [person, setPerson] = useState<string | null>(null);
  const [amount, setAmount] = useState('500');
  const [pin, setPin] = useState('');
  const [step, setStep] = useState<'who' | 'amount' | 'pin' | 'done'>('who');
  const [error, setError] = useState<string | null>(null);
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">Send money</Text>
      {step === 'who' ? PEOPLE.map(([n, p]) => <ListItem key={n} icon="user" tone="sky" title={n} sub={p} onPress={() => {setPerson(n); setStep('amount');}} />)
        : step === 'amount' ? (
          <>
            <Text color="muted">To {person}</Text>
            <FormField label="Amount" keyboardType="number-pad" value={amount} error={error} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setError(null);}} />
            <Button label="Send" onPress={() => {const e = sendMoneyError(Number(amount), balance); if (e) {setError(e); toast(e);} else {setStep('pin');}}} />
          </>
        ) : step === 'pin' ? (
          <PinPad length={4} value={pin} onChange={setPin} onSubmit={() => {
            if (sendMoneyError(Number(amount), balance)) {return;}
            dispatch(walletActions.move({title: `Sent · ${person}`, amt: -Number(amount)}));
            setStep('done');
          }} />
        ) : (
          <View>
            <Text variant="h2" color="good">{inr(Number(amount))} sent to {person}</Text>
            <Button label="Done" onPress={() => navigation.goBack()} />
          </View>
        )}
      <Chip label="Close" onPress={() => navigation.goBack()} />
    </SheetLayout>
  );
};
