import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Button, Icon, Text} from '../../components/atoms';
import {Band, Card, ChipRow, FormField, ListItem} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {APP_SETTINGS} from '../../data/catalog';
import {selectLoans} from '../../features/loans/selectors';
import {submitFunding} from '../../features/loans/thunks';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {size, space} from '../../theme';
import {LoanOffers} from './LoanOfferScreens';
import {digits, inr} from '../../utils/format';
import {messages} from '../../utils/validators';

export const MoneyScreen = ({navigation}: ScreenProps<'Money'>) => {
  const t = useT();
  const loans = useAppSelector(selectLoans).items;
  return (
    <ScreenLayout title={t('Want Money?')} onBack={() => navigation.goBack()}>
      <Band g="violet" eyebrow="Money options" title="Need money? We help you find it." text="Fill in one form. Partner lenders can then offer you a loan." />
      {loans.length ? <Card>{loans.map(l => <ListItem key={l.ts} icon="money" tone="good" title={`${l.name} · ${inr(l.amt)}`} sub={`${l.lender} · EMI ${inr(l.emi)} × ${l.tenure}`} />)}</Card> : null}
      <Card>
        <ListItem icon="money" tone="violet" title="Apply for a loan" sub="One form for all our partner lenders" onPress={() => navigation.navigate('Loan')} />
        <ListItem icon="receipt" tone="sky" title="My loan applications" sub="Check the status" onPress={() => navigation.navigate('MyLoans')} />
        <ListItem icon="star" tone="amber" title="Raise Funds" sub="For your idea or venture" onPress={() => navigation.navigate('RaiseFunds')} />
      </Card>
      <LoanOffers onOpen={id => navigation.navigate('LoanOffer', {id})} />
      <Text variant="small" color="muted">Loans are offered by RBI-regulated partner lenders. KAMALO is a lending service provider and shares your application with them only if you agree.</Text>
    </ScreenLayout>
  );
};

export const RaiseFundsScreen = ({navigation}: ScreenProps<'RaiseFunds'>) => {
  const [name, setName] = useState('');
  const [pickedStage, setStage] = useState<string>();
  const stage = pickedStage ?? APP_SETTINGS.loanForm.stages[0] ?? '';
  const [amount, setAmount] = useState('');
  const [pitch, setPitch] = useState('');
  const [missing, setMissing] = useState<'name' | 'amount' | 'pitch' | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const dispatch = useAppDispatch();
  return (
    <ScreenLayout title="Raise Funds" onBack={() => navigation.goBack()}>
      {done ? (
        <><View style={styles.centre}><Icon name="check" color="good" size={size.coinXl} /><Text variant="h2">Request received</Text></View><Button label="Back to home" onPress={() => navigation.popTo('Tabs', {screen: 'Home'})} /></>
      ) : (
        <>
          <Band g="sunset" eyebrow="For your idea or venture" title="Raise Funds" />
          <FormField label="Business name" value={name} onChangeText={v => {setName(v); setMissing(null);}} error={missing === 'name' ? messages.businessName : null} />
          {APP_SETTINGS.loanForm.stages.length ? <ChipRow options={APP_SETTINGS.loanForm.stages} value={stage} onChange={setStage} /> : null}
          <FormField label="Amount needed" keyboardType="number-pad" value={amount} onChangeText={v => {setAmount(digits(v)); setMissing(null);}} error={missing === 'amount' ? messages.amount : null} />
          <FormField label="Your pitch" multiline value={pitch} onChangeText={v => {setPitch(v); setMissing(null);}} error={missing === 'pitch' ? messages.pitch : null} />
          {failure ? <Text color="bad">{failure}</Text> : null}
          <Button label="Submit" loading={busy} onPress={async () => {
            const gap = !name.trim() ? 'name' : !(Number(amount) > 0) ? 'amount' : !pitch.trim() ? 'pitch' : null;
            if (gap) {setMissing(gap); return;}
            setBusy(true); setFailure(null);
            const res = await dispatch(submitFunding({name: name.trim(), stage, amount: Number(amount), pitch: pitch.trim()}));
            setBusy(false);
            if (submitFunding.fulfilled.match(res)) {setDone(true);} else {setFailure(res.error.message ?? 'Could not send the request');}
          }} />
        </>
      )}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({centre: {alignItems: 'center', gap: space.md}});
