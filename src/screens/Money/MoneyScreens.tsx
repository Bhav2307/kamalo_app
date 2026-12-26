import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Button, Icon, ProgressBar, Text, Toggle} from '../../components/atoms';
import {Band, Card, ChipRow, FormField, ListItem, OtpBoxes, Row} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {LENDERS, LOANS} from '../../data/catalog';
import {selectLoans} from '../../features/loans/selectors';
import {lendingKfs, lendingOffers} from '../../features/loans/api';
import {acceptLoan, submitFunding} from '../../features/loans/thunks';
import {env} from '../../services/env';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {size, space} from '../../theme';
import {inr, uid} from '../../utils/format';
import {loanMax, LoanProduct, loanQuote, loanStart} from '../../utils/rules';
import {messages} from '../../utils/validators';

const allowed = (p: LoanProduct, kyc: string) => (p.kyc === 'min' ? kyc !== 'none' : kyc === 'full');

export const MoneyScreen = ({navigation}: ScreenProps<'Money'>) => {
  const t = useT();
  const loans = useAppSelector(selectLoans).items;
  return (
    <ScreenLayout title={t('Want Money?')} onBack={() => navigation.goBack()}>
      <Band g="violet" eyebrow="Money options" title="Need money? We help you find it." text="Compare offers from regulated partner lenders. Checking eligibility does not affect your credit score." />
      {loans.length ? <Card>{loans.map(l => <ListItem key={l.ts} icon="money" tone="good" title={`${l.name} · ${inr(l.amt)}`} sub={`${l.lender} · EMI ${inr(l.emi)} × ${l.tenure}`} />)}</Card> : null}
      <Card>
        {LOANS.map(p => <ListItem key={p.key} icon="money" tone="violet" title={p.name} sub={p.hint} onPress={() => navigation.navigate('Loan', {key: p.key})} />)}
        <ListItem icon="star" tone="amber" title="Raise Funds" sub="For your idea or venture" onPress={() => navigation.navigate('RaiseFunds')} />
      </Card>
      <Text variant="small" color="muted">Loans are offered by RBI-regulated partner lenders. KAMALO is a lending service provider and shows each lender's name and Key Fact Statement before you accept.</Text>
    </ScreenLayout>
  );
};

export const LoanScreen = ({navigation, route}: ScreenProps<'Loan'>) => {
  const p = LOANS.find(x => x.key === route.params.key)!;
  const dispatch = useAppDispatch();
  const kyc = useAppSelector(s => s.auth.kyc);
  const {status, error: failure} = useAppSelector(selectLoans);
  const [step, setStep] = useState<'check' | 'offers' | 'kfs' | 'sign' | 'done'>('check');
  const [job, setJob] = useState('Salaried');
  const [income, setIncome] = useState(45000);
  const [employer, setEmployer] = useState('');
  const [day, setDay] = useState('1');
  const [lender, setLender] = useState<0 | 1>(0);
  const [amount, setAmount] = useState(0);
  const [tenure, setTenure] = useState(p.tenures[Math.min(1, p.tenures.length - 1)]);
  const [consent, setConsent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ref, setRef] = useState('');
  const [checking, setChecking] = useState(false);
  const [kfs, setKfs] = useState<{emi: number; fee: number; interest: number; total: number; rate: number} | null>(null);
  const lenderId = lender === 0 ? 'A' : 'B';
  const q = loanQuote(p, lender, amount, tenure);
  const sign = async (v: string) => {
    setCode(v);
    if (v.length !== 6 || status === 'loading') {return;}
    const res = await dispatch(acceptLoan({key: p.key, loan: {name: p.name, amt: amount, lender: LENDERS[lender], emi: q.emi, tenure, ts: Date.now()}, app: {income, employment: job, lender: lenderId, otp: v}}));
    if (acceptLoan.fulfilled.match(res)) {setRef(uid('LN')); setStep('done');} else {setCode('');}
  };
  if (!allowed(p, kyc)) {
    return (
      <ScreenLayout title={p.name} onBack={() => navigation.goBack()}>
        <Card><Text variant="h3">{p.kyc === 'min' ? 'Minimum KYC needed' : 'Full KYC needed'}</Text><Button label="Complete KYC" onPress={() => navigation.navigate('Kyc')} /></Card>
      </ScreenLayout>
    );
  }
  const change = (d: number) => setAmount(Math.min(loanMax(p, income), Math.max(p.min, amount + d)));
  return (
    <ScreenLayout title={p.name} onBack={() => navigation.goBack()}>
      <ProgressBar pct={{check: 25, offers: 50, kfs: 75, sign: 90, done: 100}[step]} tone="good" />
      {step === 'check' ? (
        <>
          <Text variant="small" color="muted">Employment</Text>
          <ChipRow options={['Salaried', 'Self-employed', 'Business']} value={job} onChange={setJob} />
          <Card>
            <Row label="Monthly income" value={inr(income)} />
            <View style={styles.between}>
              <Button small variant="ghost" label="−5,000" onPress={() => setIncome(Math.max(15000, income - 5000))} />
              <Button small variant="ghost" label="+5,000" onPress={() => setIncome(Math.min(300000, income + 5000))} />
            </View>
          </Card>
          {p.key === 'salary' ? <><FormField label="Employer" value={employer} onChangeText={setEmployer} /><Text variant="small" color="muted">Salary date</Text><ChipRow options={['1', '5', '7', '10']} value={day} onChange={setDay} /></> : null}
          {error ? <Text color="bad">{error}</Text> : null}
          <Button label="Check offers" loading={checking} onPress={async () => {
            setError(null);
            let start = loanStart(p, income);
            if (!env.useMock) {
              // The server decides who may borrow and how much. Its message is shown as it is.
              setChecking(true);
              try {start = (await lendingOffers(p.key, income)).initial_amount || start;} catch (e) {setError((e as Error).message); setChecking(false); return;}
              setChecking(false);
            }
            setAmount(Math.max(p.min, start)); setStep('offers');
          }} />
        </>
      ) : step === 'offers' ? (
        <>
          <Card>{LENDERS.map((l, i) => <ListItem key={l} icon="money" title={l} sub={p.flat ? `Flat fee ${inr(p.fee[i])}` : `${p.rate[i]}% a year · fee ${p.fee[i]}%`}
            right={lender === i ? <Icon name="check" color="good" /> : <View />} onPress={() => setLender(i as 0 | 1)} />)}</Card>
          <Card>
            <Row label="Amount" value={inr(amount)} />
            <View style={styles.between}>
              {[-10000, -1000, 1000, 10000].map(d => <Button key={d} small variant="ghost" label={d > 0 ? `+${d}` : `${d}`} onPress={() => change(d)} />)}
            </View>
            <Text variant="small" color="muted">Up to {inr(loanMax(p, income))}</Text>
            {p.tenures.length > 1 ? <ChipRow options={p.tenures.map(x => `${x} months`)} value={`${tenure} months`} onChange={v => setTenure(parseInt(v, 10))} /> : null}
          </Card>
          <Card><Row label={p.flat ? 'Repay on salary date' : 'EMI'} value={inr(q.emi)} tone="copperHi" /><Row label="Total payable" value={inr(q.total)} /></Card>
          <Button label="Continue" loading={checking} onPress={async () => {
            setKfs(null);
            if (!env.useMock) {
              setChecking(true);
              try {setKfs(await lendingKfs({type: p.key, income, lender: lenderId, amount, tenure}));} catch (e) {setError((e as Error).message); setChecking(false); return;}
              setChecking(false);
            }
            setStep('kfs');
          }} />
        </>
      ) : step === 'kfs' ? (
        <>
          <Card>
            <Text variant="title">Key Fact Statement</Text>
            <Row label="Lender" value={LENDERS[lender]} /><Row label="Loan amount" value={inr(amount)} /><Row label="Interest rate" value={p.flat ? 'Flat fee' : `${kfs?.rate ?? p.rate[lender]}% a year`} />
            <Row label="Processing fee" value={inr(kfs?.fee ?? q.fee)} /><Row label="Total interest" value={inr(kfs?.interest ?? q.interest)} /><Row label="Tenure" value={`${tenure} month${tenure > 1 ? 's' : ''}`} /><Row label="Total payable" value={inr(kfs?.total ?? q.total)} />
          </Card>
          <ListItem title="I accept the Key Fact Statement" right={<Toggle label="Accept" on={consent} onPress={() => {setConsent(!consent); setError(null);}} />} />
          {error ? <Text color="bad">{error}</Text> : null}
          <Button label="E-sign and accept" onPress={() => (consent ? setStep('sign') : setError(messages.kfs))} />
        </>
      ) : step === 'sign' ? (
        <>
          <Text color="muted">Enter the e-sign OTP</Text>
          <OtpBoxes value={code} onChange={sign} />
          {failure ? <Text color="bad">{failure}</Text> : null}
        </>
      ) : (
        <>
          <View style={styles.centre}><Icon name="check" color="good" size={size.coinXl} /><Text variant="h2">Approved!</Text><Text color="muted">Reference {ref}</Text></View>
          <Button label="Back to home" onPress={() => navigation.popTo('Tabs', {screen: 'Home'})} />
        </>
      )}
    </ScreenLayout>
  );
};

export const RaiseFundsScreen = ({navigation}: ScreenProps<'RaiseFunds'>) => {
  const [name, setName] = useState('');
  const [stage, setStage] = useState('Idea');
  const [amount, setAmount] = useState('');
  const [pitch, setPitch] = useState('');
  const [missing, setMissing] = useState(false);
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
          <FormField label="Business name" value={name} onChangeText={v => {setName(v); setMissing(false);}} error={missing ? ' ' : null} />
          <ChipRow options={['Idea', 'Early revenue', 'Growing', 'Established']} value={stage} onChange={setStage} />
          <FormField label="Amount needed" keyboardType="number-pad" value={amount} onChangeText={setAmount} />
          <FormField label="Your pitch" multiline value={pitch} onChangeText={setPitch} />
          {failure ? <Text color="bad">{failure}</Text> : null}
          <Button label="Submit" loading={busy} onPress={async () => {
            if (!name.trim()) {setMissing(true); return;}
            setBusy(true); setFailure(null);
            const res = await dispatch(submitFunding({name: name.trim(), stage, amount: Number(amount) || 0, pitch: pitch.trim()}));
            setBusy(false);
            if (submitFunding.fulfilled.match(res)) {setDone(true);} else {setFailure(res.error.message ?? 'Could not send the request');}
          }} />
        </>
      )}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({between: {flexDirection: 'row', justifyContent: 'space-between'}, centre: {alignItems: 'center', gap: space.md}});
