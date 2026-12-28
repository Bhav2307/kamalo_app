import React, {useState} from 'react';
import {View} from 'react-native';
import {Button, Chip, Text} from '../../components/atoms';
import {Band, Card, ChipRow, EmptyState, FormField, ListItem, PinPad, Section} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {APP_SETTINGS, LIMITS, PEOPLE} from '../../data/catalog';
import {env} from '../../services/env';
import {selectWallet} from '../../features/wallet/selectors';
import {sendMoney} from '../../features/wallet/thunks';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {fmtDateTime, inr} from '../../utils/format';
import {demoValue} from '../../utils/demo';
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
          <Band g="violet" eyebrow="Wallet balance" title={inr(wallet.bal)} text={`Limit ${kyc === 'full' ? inr(LIMITS.walletBalance) : `${inr(LIMITS.walletMonthly)} a month`}`} />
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
  const [amount, setAmount] = useState(demoValue('1000'));
  const [error, setError] = useState<string | null>(null);
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">Add money</Text>
      <FormField label="Amount" keyboardType="number-pad" value={amount} error={error} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setError(null);}} />
      <ChipRow options={APP_SETTINGS.quickAmounts.wallet.map(a => `+${a}`)} value={`+${amount}`} onChange={v => setAmount(v.slice(1))} />
      <Button label="Proceed" onPress={() => {
        const e = addMoneyError(Number(amount), kyc);
        if (e) {setError(e); return;}
        navigation.replace('Payment', {request: {kind: 'walletAdd', title: 'Add money to wallet', brand: null, amount: Number(amount), coins: 0, noCoins: true, server: {purpose: 'wallet', amount: Number(amount)}}});
      }} />
    </SheetLayout>
  );
};

export const SendMoneySheet = ({navigation}: ScreenProps<'SendMoney'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const balance = useAppSelector(s => s.wallet.bal);
  const people = useAppSelector(s => s.wallet.people);
  const contacts: {id: string; name: string; sub?: string}[] = people?.length ? people : !env.useMock ? [] : PEOPLE.map(([name, sub]) => ({id: name, name, sub}));
  const [person, setPerson] = useState<{id: string; name: string} | null>(null);
  const [amount, setAmount] = useState(demoValue('500'));
  const [pin, setPin] = useState('');
  const [step, setStep] = useState<'who' | 'amount' | 'pin' | 'done'>('who');
  const [error, setError] = useState<string | null>(null);
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      <Text variant="h3">Send money</Text>
      {step === 'who' && !contacts.length ? <EmptyState text="No contacts to send to yet." /> : step === 'who' ? contacts.map(c => <ListItem key={c.id} icon="user" tone="sky" title={c.name} sub={c.sub} onPress={() => {setPerson(c); setStep('amount');}} />)
        : step === 'amount' ? (
          <>
            <Text color="muted">To {person?.name}</Text>
            <FormField label="Amount" keyboardType="number-pad" value={amount} error={error} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setError(null);}} />
            <Button label="Send" onPress={() => {const e = sendMoneyError(Number(amount), balance); if (e) {setError(e); toast(e);} else {setStep('pin');}}} />
          </>
        ) : step === 'pin' ? (
          <PinPad length={4} value={pin} onChange={setPin} onSubmit={async () => {
            if (sendMoneyError(Number(amount), balance) || !person) {return;}
            const res = await dispatch(sendMoney({to: person.id, name: person.name, amount: Number(amount)}));
            if (sendMoney.rejected.match(res)) {toast(res.error.message ?? 'Could not send the money'); setPin(''); setStep('amount'); return;}
            setStep('done');
          }} />
        ) : (
          <View>
            <Text variant="h2" color="good">{inr(Number(amount))} sent to {person?.name}</Text>
            <Button label="Done" onPress={() => navigation.goBack()} />
          </View>
        )}
      <Chip label="Close" onPress={() => navigation.goBack()} />
    </SheetLayout>
  );
};
