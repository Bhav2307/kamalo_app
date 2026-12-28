import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Button, Icon, ProgressBar, Text, Toggle} from '../../components/atoms';
import {Band, Card, ChipRow, EmptyState, FormField, ListItem, OtpBoxes, Row} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {APP_SETTINGS, LENDERS, LOANS} from '../../data/catalog';
import {selectLoans} from '../../features/loans/selectors';
import {LoanOffers, lendingKfs, lendingOffers} from '../../features/loans/api';
import {acceptLoan, submitFunding} from '../../features/loans/thunks';
import {env} from '../../services/env';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {size, space} from '../../theme';
import {demoValue} from '../../utils/demo';
import {inr} from '../../utils/format';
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

export const LoanScreen = (props: ScreenProps<'Loan'>) => {
  const p = LOANS.find(x => x.key === props.route.params.key);
  if (!p) {return <ScreenLayout title="Loan" onBack={() => props.navigation.goBack()}><EmptyState text="This loan is not available right now." /></ScreenLayout>;}
  return <LoanFlow {...props} p={p} />;
};

const LoanFlow = ({navigation, p}: ScreenProps<'Loan'> & {p: LoanProduct}) => {
  const dispatch = useAppDispatch();
  const kyc = useAppSelector(s => s.auth.kyc);
  const {status, error: failure} = useAppSelector(selectLoans);
  const [step, setStep] = useState<'check' | 'offers' | 'kfs' | 'sign' | 'done'>('check');
  const [job, setJob] = useState(APP_SETTINGS.loanForm.employment[0]);
  const [incomeText, setIncomeText] = useState(demoValue('45000'));
  const income = Number(incomeText) || 0;
  const [offers, setOffers] = useState<LoanOffers | null>(null);
  const [employer, setEmployer] = useState('');
  const [day, setDay] = useState(APP_SETTINGS.loanForm.salaryDates[0]);
  const [lender, setLender] = useState(0);
  const [amount, setAmount] = useState(0);
  const [tenure, setTenure] = useState(p.tenures[Math.min(1, p.tenures.length - 1)]);
  const [consent, setConsent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ref, setRef] = useState('');
  const [checking, setChecking] = useState(false);
  const [kfs, setKfs] = useState<{emi: number; fee: number; interest: number; total: number; rate: number} | null>(null);
  // The server's own offers for this user win. Until it sends lenders, the list from the config is used (A, B, ... are its ids).
  const lenders = offers?.lenders?.length ? offers.lenders
    : LENDERS.slice(0, p.rate.length).map((name, i) => ({id: String.fromCharCode(65 + i), name, rate: p.rate[i], fee: p.fee[i]}));
  const chosen = lenders[lender] as (typeof lenders)[number] | undefined;
  const lenderId = chosen?.id ?? '';
  const tenures = offers?.tenures?.length ? offers.tenures : p.tenures;
  const max = offers?.max_amount || loanMax(p, income);
  const q = loanQuote({...p, rate: lenders.map(x => x.rate), fee: lenders.map(x => x.fee)}, lender, amount, tenure);
  const sign = async (v: string) => {
    setCode(v);
    if (v.length !== 6 || status === 'loading') {return;}
    const res = await dispatch(acceptLoan({key: p.key, loan: {name: p.name, amt: amount, lender: chosen?.name ?? '', emi: q.emi, tenure, ts: Date.now()}, app: {income, employment: job, lender: lenderId, otp: v}}));
    if (acceptLoan.fulfilled.match(res)) {setRef(res.payload.id ?? ''); setStep('done');} else {setCode('');}
  };
  if (!allowed(p, kyc)) {
    return (
      <ScreenLayout title={p.name} onBack={() => navigation.goBack()}>
        <Card><Text variant="h3">{p.kyc === 'min' ? 'Minimum KYC needed' : 'Full KYC needed'}</Text><Button label="Complete KYC" onPress={() => navigation.navigate('Kyc')} /></Card>
      </ScreenLayout>
    );
  }
  const change = (d: number) => setAmount(Math.min(max, Math.max(offers?.min_amount ?? p.min, amount + d)));
  return (
    <ScreenLayout title={p.name} onBack={() => navigation.goBack()}>
      <ProgressBar pct={{check: 25, offers: 50, kfs: 75, sign: 90, done: 100}[step]} tone="good" />
      {step === 'check' ? (
        <>
          <Text variant="small" color="muted">Employment</Text>
          <ChipRow options={APP_SETTINGS.loanForm.employment} value={job} onChange={setJob} />
          <FormField label="Monthly income" keyboardType="number-pad" value={incomeText} onChangeText={v => {setIncomeText(v.replace(/\D/g, '')); setError(null);}} />
          {p.key === 'salary' ? <><FormField label="Employer" value={employer} onChangeText={setEmployer} /><Text variant="small" color="muted">Salary date</Text><ChipRow options={APP_SETTINGS.loanForm.salaryDates} value={day} onChange={setDay} /></> : null}
          {error ? <Text color="bad">{error}</Text> : null}
          <Button label="Check offers" loading={checking} onPress={async () => {
            if (!(income > 0)) {setError(messages.income); return;}
            setError(null);
            let start = loanStart(p, income);
            if (!env.useMock) {
              // The server decides who may borrow and how much. Its message is shown as it is.
              setChecking(true);
              try {
                const o = await lendingOffers(p.key, income);
                start = o.initial_amount || start;
                setOffers(o); setLender(0);
                if (o.initial_tenure) {setTenure(o.initial_tenure);}
              } catch (e) {setError((e as Error).message); setChecking(false); return;}
              setChecking(false);
            }
            setAmount(Math.max(p.min, start)); setStep('offers');
          }} />
        </>
      ) : step === 'offers' ? (
        <>
          <Card>{lenders.map((x, i) => <ListItem key={x.id} icon="money" title={x.name} sub={p.flat ? `Flat fee ${inr(x.fee)}` : `${x.rate}% a year · fee ${x.fee}%`}
            right={lender === i ? <Icon name="check" color="good" /> : <View />} onPress={() => setLender(i)} />)}</Card>
          <Card>
            <Row label="Amount" value={inr(amount)} />
            <View style={styles.between}>
              {[-10000, -1000, 1000, 10000].map(d => <Button key={d} small variant="ghost" label={d > 0 ? `+${d}` : `${d}`} onPress={() => change(d)} />)}
            </View>
            <Text variant="small" color="muted">Up to {inr(max)}</Text>
            {tenures.length > 1 ? <ChipRow options={tenures.map(x => `${x} months`)} value={`${tenure} months`} onChange={v => setTenure(parseInt(v, 10))} /> : null}
          </Card>
          <Card><Row label={p.flat ? 'Repay on salary date' : 'EMI'} value={inr(q.emi)} tone="copperHi" /><Row label="Total payable" value={inr(q.total)} /></Card>
          {error ? <Text color="bad">{error}</Text> : null}
          <Button label="Continue" loading={checking} disabled={!chosen} onPress={async () => {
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
            <Row label="Lender" value={chosen?.name ?? ''} /><Row label="Loan amount" value={inr(amount)} /><Row label="Interest rate" value={p.flat ? 'Flat fee' : `${kfs?.rate ?? chosen?.rate}% a year`} />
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
          <View style={styles.centre}><Icon name="check" color="good" size={size.coinXl} /><Text variant="h2">Approved!</Text>{ref ? <Text color="muted">Reference {ref}</Text> : null}</View>
          <Button label="Back to home" onPress={() => navigation.popTo('Tabs', {screen: 'Home'})} />
        </>
      )}
    </ScreenLayout>
  );
};

export const RaiseFundsScreen = ({navigation}: ScreenProps<'RaiseFunds'>) => {
  const [name, setName] = useState('');
  const [stage, setStage] = useState(APP_SETTINGS.loanForm.stages[0]);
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
          <ChipRow options={APP_SETTINGS.loanForm.stages} value={stage} onChange={setStage} />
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
