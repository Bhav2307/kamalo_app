import {useFocusEffect, usePreventRemove} from '@react-navigation/native';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Badge, Button, Icon, ProgressBar, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, FormField, ListItem, Row, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {getLoanForm, getLoanOffer, submitLoan} from '../../features/loans/api';
import {selectApplications} from '../../features/loans/selectors';
import {addApplication, loadApplication, loadApplications} from '../../features/loans/thunks';
import {LoanApplication, LoanForm, LoanFormProduct, LoanOffer, LoanTerms} from '../../features/loans/types';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {size, space, Tone} from '../../theme';
import type {PayRequest} from '../../types/models';
import {digits, fmt, fmtDate, inr, money, months} from '../../utils/format';
import {ApiError} from '../../services/apiClient';
import {isAadhaar, isAccountNumber, isEmail, isIfsc, isPan, messages} from '../../utils/validators';

const MAX_STATES = 6;

const EMPTY = {
  loanType: '', occupation: '', amount: '', tenure: 0,
  name: '', email: '', income: '', purpose: '', city: '', state: '',
  pan: '', aadhaar: '', bankName: '', account: '', ifsc: '',
};
type Fields = typeof EMPTY;
type Problem = {field: keyof Fields | 'consent' | null; message: string};

/** What can be chosen. An offer brings its own limits and lists, which replace those of the form. */
interface Choices {products: LoanFormProduct[]; occupations: string[]; states: string[]; stateNeeded: boolean}
const choicesOf = (form: LoanForm, offer?: LoanOffer): Choices => (offer
  ? {products: [{loan_type: offer.loan_type, min_amount: offer.amount_min, max_amount: offer.amount_max, tenures: offer.tenures}], occupations: offer.occupations, states: offer.states, stateNeeded: true}
  : {products: form.products, occupations: form.occupations, states: form.states, stateNeeded: false});
const only = (list: string[]) => (list.length === 1 ? list[0] : '');
const offerFields = (o: LoanOffer): Partial<Fields> => ({loanType: o.loan_type, occupation: only(o.occupations), state: only(o.states)});

const loanProblem = (f: Fields, can: Choices): Problem | null => {
  const p = can.products.find(x => x.loan_type === f.loanType);
  if (!p) {return {field: 'loanType', message: messages.loanType};}
  if (!f.occupation) {return {field: 'occupation', message: messages.occupation};}
  const amount = Number(f.amount);
  if (!(amount >= p.min_amount && amount <= p.max_amount)) {return {field: 'amount', message: `Enter an amount from ${inr(p.min_amount)} to ${inr(p.max_amount)}`};}
  return p.tenures.includes(f.tenure) ? null : {field: 'tenure', message: messages.tenure};
};
/** PAN, Aadhaar and bank details may be left out, and so may the state unless an offer asks for it. What is given must be right. */
const personProblem = (f: Fields, can: Choices, consent: boolean): Problem | null => {
  const bank = !!f.account || !!f.ifsc;
  return !f.name.trim() ? {field: 'name', message: messages.name}
    : !isEmail(f.email.trim()) ? {field: 'email', message: messages.email}
    : !(Number(f.income) > 0) ? {field: 'income', message: messages.income}
    : !f.purpose.trim() ? {field: 'purpose', message: messages.purpose}
    : (f.state || can.stateNeeded) && !can.states.includes(f.state) ? {field: 'state', message: messages.state}
    : f.pan && !isPan(f.pan) ? {field: 'pan', message: messages.pan}
    : f.aadhaar && !isAadhaar(f.aadhaar) ? {field: 'aadhaar', message: messages.aadhaar}
    : bank && !isAccountNumber(f.account) ? {field: 'account', message: messages.account}
    : bank && !isIfsc(f.ifsc) ? {field: 'ifsc', message: messages.ifsc}
    : !consent ? {field: 'consent', message: messages.consent} : null;
};

/** Null when the server could not say. */
const hasEnded = async (offerId: string): Promise<boolean | null> => {
  try {await getLoanOffer(offerId); return false;} catch (e) {return e instanceof ApiError && e.status === 409 ? true : null;}
};

export const LoanScreen = ({navigation, route}: ScreenProps<'Loan'>) => {
  const offer = route.params?.offer;
  const dispatch = useAppDispatch();
  const toast = useToast();
  const user = useAppSelector(s => s.auth);
  const [form, setForm] = useState<LoanForm | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState<'loan' | 'person'>('loan');
  // PAN, Aadhaar and bank details live only here and are gone when the screen closes.
  const [f, setF] = useState<Fields>({...EMPTY, name: user.name, email: user.email, ...(offer ? offerFields(offer) : {})});
  const [consent, setConsent] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {setForm(await getLoanForm());} catch (e) {setLoadError((e as Error).message || messages.unknown);}
  }, []);
  useEffect(() => {load();}, [load]);

  usePreventRemove(step === 'person', ({data}) => {
    // Only Back returns to the first step. Going to My Loans or signing out leaves the form.
    if (data.action.type !== 'GO_BACK' && data.action.type !== 'POP') {navigation.dispatch(data.action); return;}
    // An application that is on its way cannot be taken back.
    if (!busy.current) {setProblem(null); setStep('loan');}
  });

  const set = (patch: Partial<Fields>) => {setF(now => ({...now, ...patch})); setProblem(null);};
  const errorOf = (field: Problem['field']) => (problem?.field === field ? problem.message : null);
  const field = (key: Exclude<keyof Fields, 'tenure'>, clean: (v: string) => string = v => v) =>
    ({value: f[key], onChangeText: (v: string) => set({[key]: clean(v)}), error: errorOf(key)});

  if (!form) {
    return (
      <ScreenLayout title="Apply for a loan" onBack={() => navigation.goBack()}>
        {loadError ? <ErrorState title="Could not load the form" text={loadError} onRetry={load} /> : <><Skeleton height={size.hero} /><Skeleton height={size.hero} /></>}
      </ScreenLayout>
    );
  }

  const can = choicesOf(form, offer);
  const product = can.products.find(p => p.loan_type === f.loanType);
  // Limits and tenures differ by loan type, so what was chosen for another type does not carry over.
  const pickType = (loanType: string) => {if (loanType !== f.loanType) {set({loanType, amount: '', tenure: 0});}};
  const next = () => {
    const wrong = loanProblem(f, can);
    setProblem(wrong);
    if (!wrong) {setStep('person');}
  };
  const send = async () => {
    if (busy.current) {return;}
    const wrong = personProblem(f, can, consent);
    setProblem(wrong);
    if (wrong) {return;}
    busy.current = true; setSending(true);
    try {
      const made = await submitLoan({
        ...(offer ? {offer_id: offer.id} : {}),
        loan_type: f.loanType, occupation: f.occupation, amount: Number(f.amount), tenure: f.tenure,
        name: f.name.trim(), email: f.email.trim(), monthly_income: Number(f.income), purpose: f.purpose.trim(), consent: true,
        ...(f.city.trim() ? {city: f.city.trim()} : {}), ...(f.state ? {state: f.state} : {}),
        ...(f.pan ? {pan: f.pan} : {}), ...(f.aadhaar ? {aadhaar: f.aadhaar} : {}),
        ...(f.bankName.trim() ? {bank_name: f.bankName.trim()} : {}), ...(f.account ? {account_number: f.account, ifsc: f.ifsc} : {}),
      });
      dispatch(addApplication(made));
      toast('Application submitted');
      navigation.replace('LoanDetails', {id: made.id});
    } catch (e) {
      const message = (e as Error).message || messages.unknown;
      if (e instanceof ApiError && e.status === 409) {
        // With an offer, 409 can also mean that the offer has ended. Only the offer itself can tell.
        const ended = offer ? await hasEnded(offer.id) : false;
        if (ended) {toast(message); navigation.popTo('Money'); return;}
        // One open application per loan type. This also covers an earlier try whose answer was lost.
        if (ended === false) {toast(message); navigation.replace('MyLoans'); return;}
      }
      setProblem({field: null, message});
    } finally {
      busy.current = false; setSending(false);
    }
  };

  const typed = f.state.trim().toLowerCase();
  // An offer needs a state and often covers only a few, so those are listed before anything is typed.
  const states = (typed || can.stateNeeded) && !can.states.includes(f.state) ? can.states.filter(s => s.toLowerCase().includes(typed)).slice(0, MAX_STATES) : [];
  const stateField = (
    <>
      <FormField label="State" placeholder="Type to search" autoCorrect={false} {...field('state')} />
      {states.map(s => <ListItem key={s} title={s} right={<View />} onPress={() => set({state: s})} />)}
    </>
  );

  return (
    <ScreenLayout key={step} title="Apply for a loan" onBack={() => navigation.goBack()}>
      <ProgressBar pct={step === 'loan' ? 50 : 100} />
      {step === 'loan' ? (
        <>
          {form.enabled ? null : <Card><Text color="warn">Loan applications are closed right now. Please check again later.</Text></Card>}
          <Card>
            {offer ? <><Row label="Lender" value={offer.lender.name} /><Row label="Loan type" value={offer.loan_type} /></> : (
              <>
                <Text variant="small" color="muted">Loan type</Text>
                <ChipRow scroll={false} options={form.loan_types.filter(x => form.products.some(p => p.loan_type === x))} value={f.loanType} onChange={pickType} />
              </>
            )}
            <Text variant="small" color="muted">Occupation</Text>
            <ChipRow scroll={false} options={can.occupations} value={f.occupation} onChange={occupation => set({occupation})} />
          </Card>
          {product ? (
            <Card>
              <FormField label="Loan amount" keyboardType="number-pad" {...field('amount', digits)} />
              <Text variant="small" color="muted">From {inr(product.min_amount)} to {inr(product.max_amount)}</Text>
              <Text variant="small" color="muted">Tenure</Text>
              <ChipRow scroll={false} options={product.tenures.map(months)} value={f.tenure ? months(f.tenure) : ''} onChange={v => set({tenure: parseInt(v, 10)})} />
            </Card>
          ) : null}
          {form.note ? <Text variant="small" color="muted">{form.note}</Text> : null}
          {problem ? <Text color="bad">{problem.message}</Text> : null}
          <Button label="Continue" disabled={!form.enabled} onPress={next} />
        </>
      ) : (
        <>
          <Card>
            <Text variant="title">Your details</Text>
            <FormField label="Full name" {...field('name')} />
            <FormField label="Email" keyboardType="email-address" autoCapitalize="none" {...field('email')} />
            <FormField label="Monthly income" keyboardType="number-pad" {...field('income', digits)} />
            <FormField label="Purpose of the loan" {...field('purpose')} />
            {offer ? stateField : null}
          </Card>
          <Card>
            <Text variant="title">Optional details</Text>
            <FormField label="City" {...field('city')} />
            {offer ? null : stateField}
            <FormField label="PAN" autoCapitalize="characters" autoCorrect={false} maxLength={10} {...field('pan', v => v.trim().toUpperCase())} />
            <FormField label="Aadhaar number" keyboardType="number-pad" maxLength={12} {...field('aadhaar', digits)} />
          </Card>
          <Card>
            <Text variant="title">Bank account (optional)</Text>
            <FormField label="Bank name" {...field('bankName')} />
            <FormField label="Account number" keyboardType="number-pad" maxLength={18} {...field('account', digits)} />
            <FormField label="IFSC" autoCapitalize="characters" autoCorrect={false} maxLength={11} {...field('ifsc', v => v.trim().toUpperCase())} />
          </Card>
          {offer ? <Text>Your application goes to {offer.lender.name} first. If they can't take it, KAMALO may send it to another partner lender.</Text> : null}
          <Card><ListItem title={form.consent} toggle={consent} onPress={() => {setConsent(!consent); setProblem(null);}} /></Card>
          {problem ? <Text color="bad">{problem.message}</Text> : null}
          <Button label="Submit application" loading={sending} onPress={send} />
        </>
      )}
    </ScreenLayout>
  );
};

const STAGES = ['Applied', 'Under review', 'Approved'
  // , 'Disbursed'
];
/** What the user reads in place of the server's status. An overdue loan is between the user and the lender. */
const SHOWN: Record<string, string> = {Rejected: 'Not approved', Defaulted: 'Disbursed'};
/** The server's own note never changes, so each status has its line here. */
const STATUS_LINE: Record<string, string> = {
  Applied: 'We have received your application.',
  'Under review': 'A partner lender is reviewing your application.',
  Approved: 'Your loan is approved. The payout is the next step.',
  Disbursed: 'Your loan has been paid out.',
  'Not approved': 'Your application was not approved.',
  Closed: 'This loan application is closed.',
};
const BADGE_TONE: Record<string, Tone> = {'Not approved': 'bad'};

const Stepper = ({at}: {at: number}) => (
  <View style={styles.stepper}>
    {STAGES.map((s, i) => (
      <View key={s} style={styles.stage}>
        <Icon name={i <= at ? 'check' : 'clock'} color={i <= at ? 'good' : 'faint'} size={size.iconSm} />
        <Text variant="small" center color={i === at ? 'text' : 'muted'}>{s}</Text>
      </View>
    ))}
  </View>
);

const feeRequest = (a: LoanApplication, fee: {amount: number; coins_back: number}): PayRequest => ({
  kind: 'loan', title: 'Loan application fee', brand: null, amount: fee.amount, coins: fee.coins_back, noCoins: true,
  server: {purpose: 'loan_fee', application: a.id},
});

const ApprovedTerms = ({terms: x}: {terms: LoanTerms}) => (
  <>
    <Row label="Loan approved amount" value={inr(x.amount)} />
    <Row label="Tenure" value={months(x.tenure)} />
    <Row label="Interest rate" value={`${x.rate}% a year`} />
    <Row label="EMI" value={inr(x.emi)} tone="copperHi" />
    {typeof x.apr === 'number' ? <Row label="APR" value={`${x.apr}%`} /> : null}
    {typeof x.fee === 'number' ? <Row label="Processing fee" value={money(x.fee)} /> : null}
  </>
);

const ApplicationCard = ({a, onPay, onOpen, children}: {a: LoanApplication; onPay: (r: PayRequest) => void; onOpen?: () => void; children?: React.ReactNode}) => {
  const status = SHOWN[a.status] ?? a.status;
  const at = STAGES.indexOf(status);
  const lender = a.terms?.lender || a.lender;
  const fee = a.fee && a.fee.amount > 0 ? a.fee : null;
  return (
    <Card>
      <ListItem icon="money" tone="violet" title={a.loan_type} sub={a.id} onPress={onOpen} />
      {at >= 0 ? <Stepper at={at} /> : <View style={styles.badge}><Badge label={status} tone={BADGE_TONE[status]} /></View>}
      {STATUS_LINE[status] ? <Text color="muted">{STATUS_LINE[status]}</Text> : null}
      {lender ? <Row label="Lender" value={lender} /> : null}
      {a.terms ? <ApprovedTerms terms={a.terms} /> : (
        <>
          <Row label="Loan applied amount" value={inr(a.amount)} />
          <Row label="Loan approved amount" value={typeof a.approved_amount === 'number' ? inr(a.approved_amount) : 'Pending'} />
          <Row label="Tenure" value={months(a.tenure)} />
          <Row label="Interest rate (indicative)" value={`${a.rate}% a year`} />
          <Row label="EMI (indicative)" value={inr(a.emi)} tone="copperHi" />
        </>
      )}
      {children}
      {/* {fee ? (
        <>
          <Text variant="small" color="muted">{fee.coins_back > 0 ? `Paying the fee is optional. You get ${fmt(fee.coins_back)} Coins back.` : 'Paying the fee is optional.'}</Text>
          <Button label={`Pay ${money(fee.amount)}`} onPress={() => onPay(feeRequest(a, fee))} />
        </>
      ) : null} */}
    </Card>
  );
};

/** Reads again each time the screen comes back into view, so it is up to date after a payment. */
const useReload = (read: () => Promise<void>) => {
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const reload = useCallback(async () => {
    try {await read(); setError(null); setLoaded(true);} catch (e) {setError((e as Error).message || messages.unknown);}
  }, [read]);
  useFocusEffect(useCallback(() => {reload();}, [reload]));
  const pull = async () => {setRefreshing(true); await reload(); setRefreshing(false);};
  return {error, loaded, refreshing, reload, pull};
};

export const MyLoansScreen = ({navigation}: ScreenProps<'MyLoans'>) => {
  const dispatch = useAppDispatch();
  const list = useAppSelector(selectApplications);
  const {error, loaded, refreshing, reload, pull} = useReload(useCallback(() => dispatch(loadApplications()), [dispatch]));
  return (
    <ScreenLayout title="My loan applications" onBack={() => navigation.goBack()} onRefresh={pull} refreshing={refreshing}>
      {error ? <ErrorState title="Could not load your applications" text={error} onRetry={reload} /> : null}
      {list.map(a => (
        <ApplicationCard key={a.id} a={a} onPay={request => navigation.navigate('Payment', {request})} onOpen={() => navigation.navigate('LoanDetails', {id: a.id})} />
      ))}
      {list.length || error ? null : loaded
        ? <EmptyState text="You have not applied for a loan yet." action="Apply for a loan" onAction={() => navigation.navigate('Loan')} />
        : <Skeleton height={size.hero} />}
    </ScreenLayout>
  );
};

export const LoanDetailsScreen = ({navigation, route}: ScreenProps<'LoanDetails'>) => {
  const {id} = route.params;
  const dispatch = useAppDispatch();
  const a = useAppSelector(selectApplications).find(x => x.id === id);
  const {error, refreshing, reload, pull} = useReload(useCallback(() => dispatch(loadApplication(id)), [dispatch, id]));
  return (
    <ScreenLayout title="Loan application" onBack={() => navigation.goBack()} onRefresh={pull} refreshing={refreshing}>
      {error ? <ErrorState title="Could not load this application" text={error} onRetry={reload} /> : null}
      {a ? (
        <ApplicationCard a={a} onPay={request => navigation.navigate('Payment', {request})}>
          <Row label="Occupation" value={a.occupation} />
          <Row label="Applied on" value={fmtDate(Date.parse(a.applied_at))} />
        </ApplicationCard>
      ) : error ? null : <Skeleton height={size.hero} />}
      <Button variant="ghost" label="My loan applications" onPress={() => navigation.popTo('MyLoans')} />
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  stepper: {flexDirection: 'row', gap: space.xs},
  stage: {flex: 1, alignItems: 'center', gap: space.xs},
  badge: {alignItems: 'flex-start'},
});
