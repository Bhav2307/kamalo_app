import React, {memo, useCallback, useState} from 'react';
import {CommonActions, useFocusEffect, useNavigation} from '@react-navigation/native';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {Button, CoinFlip, glassStyles, HalfTurn, Icon, Pop, ProgressBar, Reveal, Text, Toggle} from '../../components/atoms';
import {Card, EmptyState, FormField, ListItem, Row, SearchBar, Section, Stat, StatRow} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {SheetLayout} from '../../components/templates/SheetLayout';
import {APP_SETTINGS, Biller, COMMUNITY_EMPTY} from '../../data/catalog';
import {autoAmount, autoAmountError, autoBillers, autoLimitError, UPI_MAX} from '../../features/auto/rules';
import {selectAutoTotals, selectCommunity, selectMandates, selectWaiting} from '../../features/auto/selectors';
import {saveEmail} from '../../features/auth/thunks';
import {checkMandate, confirmMandate, removeMandate, runTestPayment, sendTestAlert, startMandate, toggleMandate, waitForBank} from '../../features/auto/thunks';
import type {BankAnswer, MandateFailure} from '../../features/auto/types';
import {fetchBill, ServerBill} from '../../features/bills/api';
import {notify} from '../../features/notifications/thunks';
import {selectWallet} from '../../features/wallet/selectors';
import {loadWallet} from '../../features/wallet/thunks';
import {useAppDispatch, useAppSelector, useT, useToast} from '../../hooks';
import type {AutoSubject, ScreenProps} from '../../navigation/types';
import {env} from '../../services/env';
import {colors, size, space} from '../../theme';
import type {AutoMethod, Debit} from '../../types/models';
import {coinValue, digits, fmt, fmtDate, inr, money} from '../../utils/format';
import {autoCoins, DAY, mandateMax, SILVER} from '../../utils/rules';
import {isEmail, messages} from '../../utils/validators';
import {NoBillersYet, numberLabel, useBillersReady} from '../shared/billers';
import {TabShell} from '../shared/TabShell';

/**
 * Every section of the tab is a memo component that reads only the state it shows, as on Home and Shop. So a switch draws
 * its own row and the totals, and not the whole screen.
 *
 * All movement runs on the UI thread and ends by itself. Only the two counting totals work in JS, for less than a second.
 * `Reveal` needs its blocks to be direct children of the page.
 */

/** The reward rules are changed in place when the catalog loads. This value changes with them. */
const useRulesAt = () => useAppSelector(s => s.home.catalogAt);
const useAutoCoins = () => useAppSelector(s => selectAutoTotals(s).coins);

/** The coin turns when the tab opens and when the monthly Coins change. */
const Title = memo(() => {
  const nav = useNavigation();
  const t = useT();
  const coins = useAutoCoins();
  return (
    <Reveal>
      <View style={styles.title}><CoinFlip s={size.coin} turn={coins} /><Text variant="h2" style={styles.grow}>{t('Auto KAMALO')}</Text><Button small label="Add" icon="plus" onPress={() => nav.navigate('AutoAdd')} /></View>
      <Text color="muted">Set up your regular payments once and keep earning every month.</Text>
    </Reveal>
  );
});

const Spending = memo(() => {
  const count = useAppSelector(s => selectAutoTotals(s).count);
  const monthly = useAppSelector(s => selectAutoTotals(s).monthly);
  return <Reveal><StatRow><Stat label="Active mandates" value={String(count)} /><Stat label="Monthly Kharcha" value={monthly} format={inr} /></StatRow></Reveal>;
});

const Earning = memo(() => {
  const coins = useAutoCoins();
  useRulesAt();
  return <Reveal><StatRow><Stat label="Coins this month" value={coins} format={fmt} tone="copperHi" /><Stat label="Tentative value" value={inr(coinValue(coins))} /></StatRow></Reveal>;
});

const Goal = memo(() => {
  const coins = useAutoCoins();
  useRulesAt();
  return (
    <Reveal><Card>
      <Text variant="title">Silver in {coins ? Math.ceil(SILVER / coins) : '—'} months from Auto KAMALO alone</Text>
      <ProgressBar pct={((coins * 12) / SILVER) * 100} />
      <Text color="muted">Work once, earn every month: {fmt(coins * 12)} Coins a year.</Text>
    </Card></Reveal>
  );
});

/** Takes plain values and not the mandate, because each sync brings new objects with the same content. */
const MandateRow = memo(({id, name, amount, next, on, order}: {id: string; name: string; amount: number; next: string; on: boolean; order: number}) => {
  const nav = useNavigation();
  const toast = useToast();
  const dispatch = useAppDispatch();
  // Decided once, so a row that moves in the list does not pop up again.
  const [first] = useState(order);
  return (
    <ListItem title={name} sub={`${inr(amount)} · next ${next}`} onPress={() => nav.navigate('MandateDetails', {id})}
      left={<Pop index={first} style={[styles.icon, glassStyles.surface]}><HalfTurn on={on}><Icon name="auto" color="sky" /></HalfTurn></Pop>}
      right={<Toggle slide label={`${name} on or off`} on={on} onPress={() => {dispatch(toggleMandate(id)); toast(on ? `${name} paused` : `${name} resumed`);}} />} />
  );
});

/** Rows after this one pop up together, so a long list does not keep the user waiting. */
const LEAD = 6;
const Mandates = memo(() => {
  const nav = useNavigation();
  const list = useAppSelector(selectMandates);
  return (
    <Reveal><Section title="Your mandates">
      {list.length
        ? <Card>{list.map((m, i) => <MandateRow key={m.id} id={m.id} name={m.n} amount={m.amt} next={m.next} on={m.on} order={Math.min(i, LEAD)} />)}</Card>
        : <EmptyState text="No automatic payments yet." action="+ Add" onAction={() => nav.navigate('AutoAdd')} />}
    </Section></Reveal>
  );
});

/** The server's list leaves these out until the bank has answered. */
const Waiting = memo(() => {
  const nav = useNavigation();
  const list = useAppSelector(selectWaiting);
  return list.length ? (
    <Reveal><Card>{list.map(w => <ListItem key={w.id} icon="auto" tone="amber" title={w.name} sub="Waiting for your bank" onPress={() => nav.navigate('AutoWaiting', {id: w.id, name: w.name})} />)}</Card></Reveal>
  ) : null;
});

const Recommended = memo(() => {
  const nav = useNavigation();
  return <Reveal><Button variant="ghost" label="SEE RECOMMENDED APPS" onPress={() => nav.navigate('AutoAdd')} /></Reveal>;
});

const Community = memo(() => {
  const nav = useNavigation();
  const community = useAppSelector(selectCommunity) ?? COMMUNITY_EMPTY;
  return (
    <>
      <Reveal><Card>
        <Text variant="title">Community</Text>
        <Row label="Members you invited" value={fmt(community.invited)} /><Row label="Active this month" value={fmt(community.active)} /><Row label="Community Coins" value={fmt(community.coins)} />
        <Button label="INVITE YOUR COMMUNITY" onPress={() => nav.navigate('ReferSheet')} />
      </Card></Reveal>
      <Reveal><Card><Text variant="title">This month</Text><Row label="Spending" value={inr(community.month.spending)} /><Row label="Auto KAMALO" value={fmt(community.month.autoCoins)} /><Row label="Community" value={fmt(community.month.communityCoins)} /><Row label="Total" value={`${fmt(community.month.total)} Coins`} tone="copperHi" /></Card></Reveal>
    </>
  );
});

export const AutoScreen = () => (
  <TabShell motion>
    <Title />
    <Spending />
    <Earning />
    <Goal />
    <Waiting />
    <Mandates />
    <Recommended />
    <Community />
  </TabShell>
);

interface Pick {category: string; biller: Biller}

/** The number and the monthly amount of one biller. Fetching the bill fills in the amount, but the server does not need it. */
const BillForm = ({picked, onBack, onNext}: {picked: Pick; onBack: () => void; onNext: (ref: string, amount: number) => void}) => {
  const {category, biller} = picked;
  const [num, setNum] = useState('');
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState<{num?: string | null; amount?: string | null}>({});
  const [bill, setBill] = useState<ServerBill | null>(null);
  const [busy, setBusy] = useState(false);
  const typed = Number(amount);
  const find = async () => {
    if (num.length < 6) {setErrors({num: messages.consumer}); return;}
    setBusy(true); setErrors({});
    try {
      const found = await fetchBill(biller.code, num);
      setBill(found); setAmount(String(autoAmount(found.amount)));
    } catch (e) {setErrors({num: (e as Error).message});}
    setBusy(false);
  };
  const next = () => {
    const found = {num: num.length < 6 ? messages.consumer : null, amount: autoAmountError(typed)};
    if (found.num || found.amount) {setErrors(found); return;}
    onNext(num, typed);
  };
  return (
    <>
      <Text variant="h3">{biller.name}</Text>
      <FormField label={numberLabel(category)} autoCapitalize="characters" editable={!busy} value={num} error={errors.num} onChangeText={v => {setNum(v.toUpperCase().trim()); setBill(null); setErrors({});}} />
      <Button variant="ghost" label="Fetch bill" loading={busy} onPress={find} />
      {bill ? <><Row label="Customer" value={bill.customer} /><Row label="This bill" value={inr(bill.amount)} /></> : null}
      <FormField label="Usual monthly bill" keyboardType="number-pad" maxLength={6} value={amount} error={errors.amount} onChangeText={v => {setAmount(digits(v)); setErrors({});}} />
      {typed > 0 ? <Row label="Coins per month" value={fmt(autoCoins(typed))} tone="copperHi" /> : null}
      <Button label="Continue" disabled={busy} onPress={next} />
      <Button variant="link" label="Change biller" disabled={busy} onPress={onBack} />
    </>
  );
};

export const AutoAddSheet = ({navigation}: ScreenProps<'AutoAdd'>) => {
  const ready = useBillersReady();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Pick | null>(null);
  const has = (...words: string[]) => words.join(' ').toLowerCase().includes(q.toLowerCase());
  const billers = autoBillers().map(g => ({...g, items: g.items.filter(b => has(g.category, b.name))})).filter(g => g.items.length);
  return (
    <SheetLayout onClose={() => navigation.goBack()}>
      {picked ? (
        <BillForm picked={picked} onBack={() => setPicked(null)}
          onNext={(ref, amount) => navigation.replace('AutoSetup', {purpose: picked.category, amount, biller: {code: picked.biller.code, name: picked.biller.name}, ref})} />
      ) : (
        <>
          <Text variant="h3">Add Auto KAMALO</Text>
          <SearchBar placeholder="Search billers" value={q} onChangeText={setQ} />
          {billers.map(g => (
            <View key={g.category}>
              <Text variant="small" color="muted">{g.category}</Text>
              {g.items.map(b => <ListItem key={b.code} icon="receipt" tone="sky" title={b.name} onPress={() => setPicked({category: g.category, biller: b})} />)}
            </View>
          ))}
          {!ready ? <NoBillersYet /> : billers.length ? null : <EmptyState text={q ? 'No billers match.' : 'No billers are available right now. Please try again later.'} />}
        </>
      )}
    </SheetLayout>
  );
};

const METHOD_NAME: Record<AutoMethod, string> = {wallet: 'KAMALO Wallet', upi: 'UPI AutoPay'};

const SubjectRows = ({subject: {purpose, biller, ref}, amount}: {subject: AutoSubject; amount: number}) => (
  <>
    <Row label="Biller" value={biller.name} /><Row label={numberLabel(purpose)} value={ref} />
    <Row label="Usual monthly bill" value={inr(amount)} />
  </>
);
const LowBalance = ({amount}: {amount: number}) => {
  const nav = useNavigation();
  return useAppSelector(s => s.wallet.bal) < amount
    ? <><Text variant="small" color="muted">Your balance is less than the usual bill. Add money before the first debit.</Text><Button small label="Add money" onPress={() => nav.navigate('AddMoney')} /></>
    : null;
};
/** Asked again on every return, because the user can have added money or done KYC. */
const useFreshWallet = () => {
  const dispatch = useAppDispatch();
  useFocusEffect(useCallback(() => {dispatch(loadWallet());}, [dispatch]));
  return useAppSelector(selectWallet);
};

/** The method and the limit are fixed when the server makes the mandate, so they are chosen before the approval. Coming back and going on makes a new one. */
export const AutoSetupScreen = ({navigation, route}: ScreenProps<'AutoSetup'>) => {
  const {amount, biller, ref} = route.params;
  const dispatch = useAppDispatch();
  const kyc = useAppSelector(s => s.auth.kyc);
  const wallet = useFreshWallet();
  const savedEmail = useAppSelector(s => s.auth.email);
  useRulesAt(); // the server can switch UPI on while this is open
  const live = APP_SETTINGS.upiAutoPay;
  const methods: AutoMethod[] = live || env.testServer ? ['wallet', 'upi'] : ['wallet'];
  const [method, setMethod] = useState<AutoMethod>('wallet');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [limit, setLimit] = useState(String(mandateMax(amount)));
  const [limitError, setLimitError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const byUpi = method === 'upi';
  const pick = (m: AutoMethod) => {
    setMethod(m); setError(null); setLimitError(null);
    if (m === 'upi' && amount <= UPI_MAX && Number(limit) > UPI_MAX) {setLimit(String(UPI_MAX));}
  };
  const noWallet = kyc === 'none' || wallet.active === false;
  const next = async () => {
    const max = Number(limit);
    const bad = autoLimitError(max, amount, method);
    if (bad) {setLimitError(bad); return;}
    // Razorpay registers a UPI mandate for a customer with an email.
    const newEmail = byUpi && !savedEmail ? email.trim() : null;
    if (newEmail !== null && !isEmail(newEmail)) {setEmailError(messages.email); return;}
    setError(null); setBusy(true);
    if (newEmail) {
      const saved = await dispatch(saveEmail(newEmail));
      if (!saveEmail.fulfilled.match(saved)) {setBusy(false); setError(saved.error.message ?? messages.unknown); return;}
    }
    const res = await dispatch(startMandate({method, amount, max, biller: biller.code, ref}));
    setBusy(false);
    // The user may have left while the server was answering.
    if (!navigation.isFocused()) {return;}
    if (startMandate.fulfilled.match(res)) {navigation.navigate('AutoApprove', {...route.params, draft: res.payload});} else {setError(res.error.message ?? messages.unknown);}
  };
  return (
    <ScreenLayout title="Set up AutoPay" onBack={() => navigation.goBack()}>
      <Card><SubjectRows subject={route.params} amount={amount} /></Card>
      <FormField label="Maximum per debit" keyboardType="number-pad" maxLength={6} editable={!busy} value={limit} error={limitError} onChangeText={v => {setLimit(digits(v)); setLimitError(null);}} />
      <Text variant="small" color="muted">A bill above this limit is not paid. You are told about it.</Text>
      {byUpi ? <Text variant="small" color="muted">With UPI the limit includes the platform fee and GST.</Text> : null}
      <Card>
        <Text variant="small" color="muted">Pay with</Text>
        {methods.map(m => (
          <ListItem key={m} icon={m === 'wallet' ? 'wallet' : 'bolt'} title={METHOD_NAME[m]} sub={m === 'upi' ? (live ? 'Debited from your bank account' : 'Test server only') : noWallet ? undefined : `Balance ${money(wallet.bal)}`}
            right={method === m ? <Icon name="check" color="good" /> : <View />} onPress={busy ? undefined : () => pick(m)} />
        ))}
        {method === 'wallet' && !noWallet ? <LowBalance amount={amount} /> : null}
      </Card>
      {byUpi && !savedEmail ? (
        <FormField label="Email" keyboardType="email-address" autoCapitalize="none" editable={!busy} value={email} error={emailError} onChangeText={v => {setEmail(v); setEmailError(null);}} />
      ) : null}
      {method === 'wallet' && noWallet ? (
        <><Text color="muted">Activate your KAMALO Wallet to use AutoPay.</Text><Button label={kyc === 'none' ? 'Activate with PAN' : 'Complete KYC'} onPress={() => navigation.navigate('Kyc')} /></>
      ) : (
        <>{error ? <Text color="bad">{error}</Text> : null}<Button label="Continue" loading={busy} onPress={next} /></>
      )}
      <Button variant="ghost" label="Not now" disabled={busy} onPress={() => navigation.goBack()} />
    </ScreenLayout>
  );
};

const UPI_NOTE = 'If your UPI app opens, approve AutoPay there. ₹1 is charged and refunded.';
const Active = ({id}: {id: string}) => {
  const nav = useNavigation<ScreenProps<'AutoApprove'>['navigation']>();
  return (
    <>
      <View style={styles.done}><Pop index={0}><Icon name="check" color="good" size={size.coinXl} /></Pop><Text variant="h2">AutoPay active</Text><Text color="muted">{id}</Text></View>
      <Button label="Go to Auto KAMALO" onPress={() => nav.popTo('Tabs', {screen: 'Auto'})} />
    </>
  );
};

/** Drawn from the mandate that the server made, not from what was picked. */
export const AutoApproveScreen = ({navigation, route}: ScreenProps<'AutoApprove'>) => {
  const {draft, ...subject} = route.params;
  const {name} = subject.biller;
  const byWallet = draft.method === 'wallet';
  const dispatch = useAppDispatch();
  const wallet = useFreshWallet();
  const [consent, setConsent] = useState(false);
  const [failure, setFailure] = useState<MandateFailure | null>(null);
  const [busy, setBusy] = useState(false);
  const [id, setId] = useState('');
  const leave = (made: boolean) => {
    // Going back must not lead to the setup step, where a second mandate could be made. Nor to this one while the bank decides.
    navigation.dispatch(state => {
      const routes: {name: string; params?: object}[] = state.routes.filter(x => x.name !== 'AutoSetup' && (made || x.name !== 'AutoApprove'));
      if (!made) {routes.push({name: 'AutoWaiting', params: {id: draft.id, name}});}
      return CommonActions.reset({...state, routes, index: routes.length - 1} as Parameters<typeof CommonActions.reset>[0]);
    });
  };
  const approve = async () => {
    if (byWallet && !consent) {setFailure({message: messages.consent}); return;}
    setFailure(null); setBusy(true);
    const res = await dispatch(confirmMandate({...draft, name}));
    setBusy(false);
    if (!confirmMandate.fulfilled.match(res)) {setFailure(res.payload ?? {message: messages.unknown}); return;}
    const made = res.payload;
    if (made) {
      setId(made.id);
      dispatch(notify({cat: 'auto', title: 'AutoPay active', body: `${name} · ${inr(draft.amount)} a month.`, link: {screen: 'MandateDetails', params: {id: made.id}}}));
    }
    leave(!!made);
  };
  if (id) {return <ScreenLayout title="Approve AutoPay" onBack={() => navigation.goBack()}><Active id={id} /></ScreenLayout>;}
  return (
    <ScreenLayout title="Approve AutoPay" onBack={() => navigation.goBack()}>
      <Card>
        <SubjectRows subject={subject} amount={draft.amount} />
        <Row label="Maximum per debit" value={inr(draft.max)} /><Row label="Frequency" value="Monthly" />
        <Row label="Starts" value={fmtDate(Date.now() + APP_SETTINGS.autoLimits.startAfterDays * DAY)} /><Row label="Valid until" value={fmtDate(Date.now() + APP_SETTINGS.autoLimits.validDays * DAY)} />
      </Card>
      <Card>
        <Row label="Pay with" value={METHOD_NAME[draft.method]} />
        {byWallet ? <><Row label="Wallet balance" value={money(wallet.bal)} /><LowBalance amount={draft.amount} /></> : <Text variant="small" color="muted">{APP_SETTINGS.upiAutoPay ? UPI_NOTE : `Test server only · ${UPI_NOTE}`}</Text>}
        <Button variant="link" label="Change payment method" disabled={busy} onPress={() => navigation.goBack()} />
      </Card>
      {byWallet ? (
        <ListItem title="I agree to pay this bill from my wallet every month" sub="Each bill is paid automatically, up to the limit above."
          right={<Toggle label="AutoPay consent" on={consent} onPress={() => {if (!busy) {setConsent(!consent); setFailure(null);}}} />} />
      ) : null}
      <Text variant="small" color="muted">As per RBI rules you are told before every debit and can cancel at any time.</Text>
      {failure ? <Text color="bad">{failure.message}</Text> : null}
      {failure?.gone ? <Button label="Start again" onPress={() => navigation.goBack()} /> : <Button label="Approve AutoPay" loading={busy} onPress={approve} />}
      {failure?.unsure ? <Button variant="ghost" label="I already approved in my UPI app" disabled={busy} onPress={() => {dispatch(waitForBank(draft.id, name)); leave(false);}} /> : null}
    </ScreenLayout>
  );
};

/** How often, and how many times, the server is asked by itself. After that the user can ask. */
const ASK_MS = 5000;
const ASK_TIMES = 24;
/** The user has approved in their UPI app. The mandate is active only once the bank has told the server. */
export const AutoWaitingScreen = ({navigation, route}: ScreenProps<'AutoWaiting'>) => {
  const {id, name} = route.params;
  const dispatch = useAppDispatch();
  const [answer, setAnswer] = useState<BankAnswer>('waiting');
  const [asking, setAsking] = useState(true);
  /** Raised by "Check again", which starts another round. */
  const [round, setRound] = useState(0);
  useFocusEffect(useCallback(() => {
    if (answer !== 'waiting') {return;}
    let on = true;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async (left: number) => {
      const said = await dispatch(checkMandate(id));
      if (!on) {return;}
      if (said !== 'waiting') {setAnswer(said); return;}
      if (left > 1) {timer = setTimeout(() => ask(left - 1), ASK_MS);} else {setAsking(false);}
    };
    setAsking(true);
    ask(round ? 1 : ASK_TIMES);
    return () => {on = false; clearTimeout(timer);};
  }, [answer, dispatch, id, round]));
  return (
    <ScreenLayout title="AutoPay" onBack={() => navigation.goBack()}>
      {answer === 'active' ? <Active id={id} /> : answer === 'failed' ? (
        <>
          <View style={styles.done}><Icon name="close" color="bad" size={size.coinXl} /><Text variant="h2">AutoPay not approved</Text><Text color="muted" center>{name}</Text><Text color="muted" center>Your bank did not approve this AutoPay. If ₹1 was charged, it is refunded.</Text></View>
          <Button label="Set up again" onPress={() => navigation.replace('AutoAdd')} />
        </>
      ) : (
        <>
          <View style={styles.done}><ActivityIndicator size="large" color={colors.copperHi} animating={asking} /><Text variant="h2">Waiting for your bank</Text><Text color="muted" center>{name}</Text><Text color="muted" center>This can take a few minutes. You can leave this screen: AutoPay starts when your bank confirms it. Please do not set it up again.</Text></View>
          <Button label="Check again" disabled={asking} onPress={() => setRound(n => n + 1)} />
          <Button variant="ghost" label="Go to Auto KAMALO" onPress={() => navigation.popTo('Tabs', {screen: 'Auto'})} />
        </>
      )}
    </ScreenLayout>
  );
};

const DebitRow = ({debit: h}: {debit: Debit}) => {
  const nav = useNavigation();
  const {orderId} = h;
  const more = h.ok ? (h.coins ? ` · ${fmt(h.coins)} Coins` : '') : h.reason ? ` · ${h.reason}` : '';
  return <ListItem title={`${inr(h.amt)} · ${h.ok ? 'Paid' : 'Failed'}`} sub={`${fmtDate(h.ts)}${more}`} onPress={orderId ? () => nav.navigate('OrderDetails', {id: orderId}) : undefined} />;
};

/** Only in builds for the test server. Each run pays the next month. */
const TestTools = ({id, on}: {id: string; on: boolean}) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [busy, setBusy] = useState<'alert' | 'run' | null>(null);
  const alert = async () => {
    setBusy('alert');
    const res = await dispatch(sendTestAlert(id));
    toast(sendTestAlert.fulfilled.match(res) ? 'Test alert sent' : res.error.message ?? messages.unknown);
    setBusy(null);
  };
  const run = async () => {
    setBusy('run');
    const res = await dispatch(runTestPayment(id));
    if (!runTestPayment.fulfilled.match(res)) {toast(res.error.message ?? messages.unknown);} else {
      const debit = res.payload;
      toast(!debit ? 'Not paid yet. It will be tried again.' : debit.ok ? `${inr(debit.amt)} paid` : debit.reason ?? 'Failed');
    }
    setBusy(null);
  };
  return (
    <Card>
      <Text variant="small" color="muted">Test server only</Text>
      <Button variant="ghost" label="Send test alert" loading={busy === 'alert'} disabled={!on || busy === 'run'} onPress={alert} />
      <Button variant="ghost" label="Run test payment" loading={busy === 'run'} disabled={!on || busy === 'alert'} onPress={run} />
    </Card>
  );
};

export const MandateDetailsScreen = ({navigation, route}: ScreenProps<'MandateDetails'>) => {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const m = useAppSelector(s => s.auto.mandates.find(x => x.id === route.params.id));
  const [confirm, setConfirm] = useState(false);
  if (!m) {return <ScreenLayout title="Mandate" onBack={() => navigation.goBack()}><EmptyState text="Mandate not found." /></ScreenLayout>;}
  return (
    <ScreenLayout title={m.n} onBack={() => navigation.goBack()}>
      <Card><Text variant="big">{inr(m.amt)}</Text><Text color="muted">every month · {m.on ? 'Active' : 'Paused'}</Text></Card>
      <Card>
        <Row label="Mandate ID" value={m.id} />
        {m.biller ? <Row label="Biller" value={m.biller} /> : null}{m.ref ? <Row label="Customer number" value={m.ref} /> : null}
        {m.method ? <Row label="Pay with" value={METHOD_NAME[m.method]} /> : null}
        <Row label="Next debit" value={m.next} /><Row label="Maximum" value={inr(m.max ?? mandateMax(m.amt))} />
      </Card>
      <Section title="Past debits">
        {m.history.length ? <Card>{m.history.map((h, i) => <DebitRow key={`${h.ts}-${i}`} debit={h} />)}</Card> : <Text color="muted">No debits yet.</Text>}
      </Section>
      {env.testServer ? <TestTools id={m.id} on={m.on} /> : null}
      <Button label={m.on ? 'Pause' : 'Resume'} onPress={() => dispatch(toggleMandate(m.id))} />
      {confirm ? (
        <Card style={styles.danger}>
          <Text variant="title">Cancel AutoPay?</Text>
          <Button variant="ghost" label="Keep it" onPress={() => setConfirm(false)} />
          <Button label="Cancel AutoPay" onPress={() => {navigation.goBack(); dispatch(removeMandate(m.id)); toast('AutoPay cancelled');}} />
        </Card>
      ) : <Button variant="ghost" label="Cancel" onPress={() => setConfirm(true)} />}
    </ScreenLayout>
  );
};
const styles = StyleSheet.create({
  title: {flexDirection: 'row', alignItems: 'center', gap: space.sm},
  grow: {flex: 1},
  icon: {width: size.iconBox, height: size.iconBox, borderRadius: size.iconBox * 0.3, alignItems: 'center', justifyContent: 'center'},
  done: {alignItems: 'center', gap: space.md, paddingVertical: space.xxxl},
  danger: {borderColor: colors.bad},
});
