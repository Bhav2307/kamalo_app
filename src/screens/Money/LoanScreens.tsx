import {useFocusEffect, usePreventRemove} from '@react-navigation/native';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Badge, Button, Icon, ProgressBar, Slider, Text} from '../../components/atoms';
import {Card, ChipRow, EmptyState, ErrorState, FormField, ListItem, Row, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {getLoanForm, getLoanLenders, getLoanOffer, submitLoan, tapLoanOffer} from '../../features/loans/api';
import {selectApplications} from '../../features/loans/selectors';
import {addApplication, loadApplication, loadApplications} from '../../features/loans/thunks';
import {LoanApplication, LoanForm, LoanFormProduct, LoanOffer, LoanTerms} from '../../features/loans/types';
import {useAppDispatch, useAppSelector, useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {size, space, Tone} from '../../theme';
import {digits, fmtDate, inr, loanTypeName, money, months} from '../../utils/format';
import {ApiError} from '../../services/apiClient';
import {isAadhaar, isAccountNumber, isIfsc, isPan, messages} from '../../utils/validators';
import {ANY, Choice, fitsOffer, LoanChoices, useChoices} from './LoanChoice';
import {LoanProfileBox, profileBlocks} from './LoanProfileBox';

const MAX_STATES = 6;

/** PAN, Aadhaar and bank details live only in the screen and are gone when it closes. */
const EMPTY = {
  loanType: '', occupation: '', amount: 0, tenure: 0, income: '', state: '',
  purpose: '', city: '', pan: '', aadhaar: '', bankName: '', account: '', ifsc: '',
};
type Fields = typeof EMPTY;
type Problem = {field: keyof Fields | 'consent' | null; message: string};
type Step = 'loan' | 'lender' | 'other';

/** What can be chosen. An offer brings its own limits and lists, which replace those of the form. */
interface Choices {products: LoanFormProduct[]; occupations: string[]; states: string[]}
const choicesOf = (form: LoanForm, offer?: LoanOffer): Choices => (offer
  ? {products: [{loan_type: offer.loan_type, min_amount: offer.amount_min, max_amount: offer.amount_max, tenures: offer.tenures}], occupations: offer.occupations, states: offer.states}
  : form);
const only = (list: string[]) => (list.length === 1 ? list[0] : '');
const offerFields = (o: LoanOffer): Partial<Fields> => ({loanType: o.loan_type, amount: o.amount_min, occupation: only(o.occupations), state: only(o.states)});

const limitProblem = (f: Fields, can: Choices): Problem | null => {
  const p = can.products.find(x => x.loan_type === f.loanType);
  return !p ? {field: 'loanType', message: messages.loanType}
    : !(f.amount >= p.min_amount && f.amount <= p.max_amount) ? {field: 'amount', message: `Enter an amount from ${inr(p.min_amount)} to ${inr(p.max_amount)}`}
    : !p.tenures.includes(f.tenure) ? {field: 'tenure', message: messages.tenure} : null;
};
const loanProblem = (f: Fields, can: Choices): Problem | null =>
  !f.occupation ? {field: 'occupation', message: messages.occupation}
    : !(Number(f.income) > 0) ? {field: 'income', message: messages.income}
    : !can.states.includes(f.state) ? {field: 'state', message: messages.state} : limitProblem(f, can);
/** All of these may be left out. What is given must be right. */
const otherProblem = (f: Fields, consent: boolean): Problem | null => {
  const bank = !!f.account || !!f.ifsc;
  return f.pan && !isPan(f.pan) ? {field: 'pan', message: messages.pan}
    : f.aadhaar && !isAadhaar(f.aadhaar) ? {field: 'aadhaar', message: messages.aadhaar}
    : bank && !isAccountNumber(f.account) ? {field: 'account', message: messages.account}
    : bank && !isIfsc(f.ifsc) ? {field: 'ifsc', message: messages.ifsc}
    : !consent ? {field: 'consent', message: messages.consent} : null;
};

/** Whether the chosen offer or lender can no longer be used. Null when the server could not say. */
const isGone = async (c: Choice, f: Fields): Promise<boolean | null> => {
  try {
    if (c.type === 'lender') {return !(await getLoanLenders(f.loanType, f.state)).some(x => x.id === c.lender.id);}
    if (c.type === 'offer') {await getLoanOffer(c.offer.id);}
    return false;
  } catch (e) {return c.type === 'offer' && e instanceof ApiError && e.status === 409 ? true : null;}
};
const choiceBody = (c: Choice) => (c.type === 'offer' ? {offer_id: c.offer.id} : c.type === 'lender' ? {lender_id: c.lender.id} : {});

export const LoanScreen = ({navigation, route}: ScreenProps<'Loan'>) => {
  // Someone who starts from an offer has chosen already, so the step with the lenders is left out.
  const [offer] = useState(route.params?.offer);
  const picked = route.params?.picked;
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [form, setForm] = useState<LoanForm | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('loan');
  const [f, setF] = useState<Fields>({...EMPTY, ...(offer ? offerFields(offer) : {})});
  const [choice, setChoice] = useState<Choice>(offer ? {type: 'offer', offer} : ANY);
  const [consent, setConsent] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [sending, setSending] = useState(false);
  const busy = useRef(false);
  const opened = useRef(false);
  const fields = useRef(f);
  fields.current = f;
  const found = useChoices({loanType: f.loanType, state: f.state, occupation: f.occupation, income: Number(f.income)}, step === 'lender');

  const load = useCallback(async () => {
    setLoadError(null);
    try {setForm(await getLoanForm());} catch (e) {setLoadError((e as Error).message || messages.unknown);}
  }, []);
  useEffect(() => {load();}, [load]);
  useFocusEffect(useCallback(() => {opened.current = false;}, []));

  /** The user agrees to share with one choice only, so another choice needs a new consent. */
  const choose = useCallback((c: Choice) => {setChoice(c); setConsent(false); setProblem(null);}, []);
  // An offer comes back from its details.
  useEffect(() => {
    if (!picked) {return;}
    // Used once, so that the same offer can be picked again later.
    navigation.setParams({picked: undefined});
    choose({type: 'offer', offer: picked});
    // Its limits can have changed since the list was read.
    if (fitsOffer(picked, fields.current.amount, fields.current.tenure)) {setStep('other');} else {setProblem({field: null, message: messages.offerLimits});}
  }, [picked, choose, navigation]);

  usePreventRemove(step !== 'loan', ({data}) => {
    // Only Back returns to the step before. Going to My Loans or signing out leaves the form.
    if (data.action.type !== 'GO_BACK' && data.action.type !== 'POP') {navigation.dispatch(data.action); return;}
    // An application that is on its way cannot be taken back.
    if (!busy.current) {setProblem(null); setStep(step === 'other' && !offer ? 'lender' : 'loan');}
  });

  const set = (patch: Partial<Fields>) => {
    setF(now => ({...now, ...patch}));
    setProblem(null);
    if (offer) {return;}
    const other = (key: keyof Fields) => key in patch && patch[key] !== f[key];
    // Lenders differ by loan type and state, and offers also by occupation and income, so the choice does not carry over.
    if (other('loanType') || other('state') || (choice.type === 'offer' && (other('occupation') || other('income')))) {choose(ANY);}
  };
  const errorOf = (field: Problem['field']) => (problem?.field === field ? problem.message : null);
  const field = (key: Exclude<keyof Fields, 'tenure' | 'amount'>, clean: (v: string) => string = v => v) =>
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
  const pickType = (loanType: string) => {if (loanType !== f.loanType) {set({loanType, amount: form.products.find(p => p.loan_type === loanType)?.min_amount ?? 0, tenure: 0});}};
  const toNext = () => {
    const wrong = unsaved ? {field: null, message: messages.profileUnsaved} : profileBlocks(form) ? {field: null, message: messages.profileFirst} : loanProblem(f, can);
    setProblem(wrong);
    if (!wrong) {setStep(offer ? 'other' : 'lender');}
  };
  const toOther = () => {
    const wrong = choice.type !== 'offer' ? limitProblem(f, can) : fitsOffer(choice.offer, f.amount, f.tenure) ? null : {field: null, message: messages.offerLimits};
    setProblem(wrong);
    if (!wrong) {setStep('other');}
  };
  const openOffer = (o: LoanOffer) => {
    // A quick second tap must not count twice.
    if (opened.current) {return;}
    opened.current = true;
    tapLoanOffer(o.id);
    navigation.navigate('LoanOffer', {id: o.id, choosing: true});
  };
  const send = async () => {
    if (busy.current) {return;}
    const wrong = otherProblem(f, consent);
    setProblem(wrong);
    if (wrong) {return;}
    busy.current = true; setSending(true);
    try {
      const made = await submitLoan({
        ...choiceBody(choice),
        loan_type: f.loanType, occupation: f.occupation, amount: f.amount, tenure: f.tenure, monthly_income: Number(f.income), state: f.state, consent: true,
        ...(f.purpose.trim() ? {purpose: f.purpose.trim()} : {}), ...(f.city.trim() ? {city: f.city.trim()} : {}),
        ...(f.pan ? {pan: f.pan} : {}), ...(f.aadhaar ? {aadhaar: f.aadhaar} : {}),
        ...(f.bankName.trim() ? {bank_name: f.bankName.trim()} : {}), ...(f.account ? {account_number: f.account, ifsc: f.ifsc} : {}),
      });
      dispatch(addApplication(made));
      toast('Application submitted');
      navigation.replace('LoanDetails', {id: made.id});
    } catch (e) {
      const message = (e as Error).message || messages.unknown;
      if (e instanceof ApiError && e.status === 409) {
        // 409 can mean that an application is open, or that the offer or the lender is gone. Only reading them again can tell.
        const gone = await isGone(choice, f);
        if (gone && offer) {toast(message); navigation.popTo('Money'); return;}
        // One open application per loan type. This also covers an earlier try whose answer was lost.
        if (gone === false) {toast(message); navigation.replace('MyLoans'); return;}
        if (gone) {choose(ANY); setStep('lender');}
      }
      setProblem({field: null, message});
    } finally {
      busy.current = false; setSending(false);
    }
  };

  const goesTo = choice.type === 'offer' ? choice.offer.lender.name : choice.type === 'lender' ? choice.lender.name : null;
  const loanTypes = form.loan_types.filter(x => form.products.some(p => p.loan_type === x));
  const typed = f.state.trim().toLowerCase();
  const states = can.states.includes(f.state) ? [] : can.states.filter(s => s.toLowerCase().includes(typed)).slice(0, MAX_STATES);
  const wrongText = problem ? <Text color="bad">{problem.message}</Text> : null;

  return (
    <ScreenLayout key={step} title={step === 'lender' ? 'Choose a lender' : 'Apply for a loan'} onBack={() => navigation.goBack()}>
      <ProgressBar pct={step === 'other' ? 100 : offer ? 50 : step === 'loan' ? 33 : 66} />
      {step === 'loan' ? (
        <>
          {form.enabled ? null : <Card><Text color="warn">Loan applications are closed right now. Please check again later.</Text></Card>}
          <LoanProfileBox form={form} onUnsaved={setUnsaved} onSaved={load} />
          {loadError ? <ErrorState title="Could not load the form" text={loadError} onRetry={load} /> : null}
          <Card>
            <Text variant="small" color="muted">Occupation</Text>
            <ChipRow scroll={false} options={can.occupations} value={f.occupation} onChange={occupation => set({occupation})} />
            <FormField label="Monthly income" keyboardType="number-pad" {...field('income', digits)} />
            <FormField label="State" placeholder="Type to search" autoCorrect={false} {...field('state')} />
            {states.map(s => <ListItem key={s} title={s} right={<View />} onPress={() => set({state: s})} />)}
          </Card>
          <Card>
            {offer ? <><Row label="Lender" value={offer.lender.name} /><Row label="Loan type" value={loanTypeName(offer.loan_type)} /></> : (
              <>
                <Text variant="small" color="muted">Loan type</Text>
                <ChipRow scroll={false} options={loanTypes.map(loanTypeName)} value={loanTypeName(f.loanType)} onChange={v => pickType(loanTypes.find(x => loanTypeName(x) === v)!)} />
              </>
            )}
            {product ? (
              <>
                <Row label="Loan amount" value={inr(f.amount)} tone="copperHi" />
                <Slider label="Loan amount" value={f.amount} min={product.min_amount} max={product.max_amount} onChange={amount => set({amount})} />
                <Text variant="small" color="muted">From {inr(product.min_amount)} to {inr(product.max_amount)}</Text>
                <Text variant="small" color="muted">Tenure</Text>
                <ChipRow scroll={false} options={product.tenures.map(months)} value={f.tenure ? months(f.tenure) : ''} onChange={v => set({tenure: parseInt(v, 10)})} />
              </>
            ) : null}
          </Card>
          {form.note ? <Text variant="small" color="muted">{form.note}</Text> : null}
          {wrongText}
          <Button label={offer ? 'Continue' : 'View lenders'} disabled={!form.enabled} onPress={toNext} />
        </>
      ) : step === 'lender' ? (
        <>
          <LoanChoices found={found} choice={choice} rate={product?.rate} amount={f.amount} tenure={f.tenure} onPick={choose} onOpen={openOffer} onFit={(amount, tenure) => set({amount, tenure})} />
          {wrongText}
          <Button label="Continue" onPress={toOther} />
        </>
      ) : (
        <>
        {/* Comment this code for temprory In future we can add this code back for optional details and bank account */}
          {/* <Card>
            <Text variant="title">Optional details</Text>
            <FormField label="Purpose of the loan" {...field('purpose')} />
            <FormField label="City" {...field('city')} />
            <FormField label="PAN" autoCapitalize="characters" autoCorrect={false} maxLength={10} {...field('pan', v => v.trim().toUpperCase())} />
            <FormField label="Aadhaar number" keyboardType="number-pad" maxLength={12} {...field('aadhaar', digits)} />
          </Card> */}
          {/* <Card>
            <Text variant="title">Bank account (optional)</Text>
            <FormField label="Bank name" {...field('bankName')} />
            <FormField label="Account number" keyboardType="number-pad" maxLength={18} {...field('account', digits)} />
            <FormField label="IFSC" autoCapitalize="characters" autoCorrect={false} maxLength={11} {...field('ifsc', v => v.trim().toUpperCase())} />
          </Card> */}
          {goesTo ? <Text>Your application goes only to {goesTo}.</Text> : null}
          <Card><ListItem title={form.consent} toggle={consent} onPress={() => {setConsent(!consent); setProblem(null);}} /></Card>
          {wrongText}
          <Button label="Submit application" loading={sending} onPress={send} />
        </>
      )}
    </ScreenLayout>
  );
};

const STAGES = ['Applied', 'Under review', 'Approved'];
/** What the user reads in place of the server's status. An overdue loan is between the user and the lender. */
const SHOWN: Record<string, string> = {Rejected: 'Not approved', Defaulted: 'Disbursed'};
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

const ApprovedTerms = ({terms: x}: {terms: LoanTerms}) => (
  <>
    <Row label="Loan approved amount" value={inr(x.amount)} />
    {x.tenure ? <Row label="Tenure" value={months(x.tenure)} /> : null}
    <Row label="Interest rate" value={`${x.rate}% a year`} />
    {x.emi ? <Row label="EMI" value={inr(x.emi)} tone="copperHi" /> : null}
    {typeof x.apr === 'number' ? <Row label="APR" value={`${x.apr}%`} /> : null}
    {typeof x.fee === 'number' ? <Row label="Processing fee" value={money(x.fee)} /> : null}
  </>
);

const ApplicationCard = ({a, onOpen, children}: {a: LoanApplication; onOpen?: () => void; children?: React.ReactNode}) => {
  const status = SHOWN[a.status] ?? a.status;
  const at = STAGES.indexOf(status);
  const lender = a.terms?.lender;
  return (
    <Card>
      <ListItem icon="money" tone="violet" title={loanTypeName(a.loan_type)} sub={a.id} onPress={onOpen} />
      {at >= 0 ? <Stepper at={at} /> : <View style={styles.badge}><Badge label={status} tone={BADGE_TONE[status]} /></View>}
      {a.lender ? <Text color="muted">Sent to {a.lender}</Text> : null}
      {lender && lender !== a.lender ? <Row label="Lender" value={lender} /> : null}
      {a.terms ? <ApprovedTerms terms={a.terms} /> : (
        <>
          <Row label="Loan applied amount" value={inr(a.amount)} />
          <Row label="Loan approved amount" value={typeof a.approved_amount === 'number' ? inr(a.approved_amount) : 'Pending'} />
          {a.tenure ? <Row label="Tenure" value={months(a.tenure)} /> : null}
          <Row label="Interest rate (indicative)" value={`${a.rate}% a year`} />
          {a.emi ? <Row label="EMI (indicative)" value={inr(a.emi)} tone="copperHi" /> : null}
        </>
      )}
      {children}
    </Card>
  );
};

/** Reads again each time the screen comes back into view, so it is up to date. */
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
        <ApplicationCard key={a.id} a={a} onOpen={() => navigation.navigate('LoanDetails', {id: a.id})} />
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
        <ApplicationCard a={a}>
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
