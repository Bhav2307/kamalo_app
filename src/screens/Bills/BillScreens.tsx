import React, {useState} from 'react';
import {Button, Text} from '../../components/atoms';
import {Band, Card, EmptyState, ErrorState, FormField, ListItem, Row, SearchBar, Section, Skeleton} from '../../components/molecules';
import {BillScan} from '../../components/organisms/BillScan';
import {TransactionList} from '../../components/organisms/TransactionList';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {Biller, BILLERS, PLANS} from '../../data/catalog';
import {loadHome} from '../../features/home/thunks';
import {selectOrders} from '../../features/orders/selectors';
import {useAppDispatch, useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {fetchBill as loadBill, ScannedBill, ServerBill} from '../../features/bills/api';
import {size} from '../../theme';
import {fmt, fmtDate, inr} from '../../utils/format';
import {DAY} from '../../utils/rules';
import {isMobile, isSubscriberId, messages} from '../../utils/validators';

/** BILLERS is filled in place when the catalogue loads. The user can be here before that, so a screen that shows it has to listen. */
const useBillersReady = (): boolean => {
  useAppSelector(s => s.home.catalogAt);
  return Object.keys(BILLERS).length > 0;
};
/** In the place of the billers while there are none: still loading, or failed. */
const NoBillersYet = () => {
  const dispatch = useAppDispatch();
  const loading = useAppSelector(s => s.home.status === 'loading');
  return loading ? <Skeleton height={size.hero} /> : <ErrorState title="Billers could not be loaded" text="Check your connection and try again." onRetry={() => dispatch(loadHome())} />;
};

export const BillsScreen = ({navigation}: ScreenProps<'Bills'>) => {
  const t = useT();
  const ready = useBillersReady();
  const bills = useAppSelector(selectOrders).filter(x => x.kind === 'bill');
  return (
    <ScreenLayout title={t('Pay bills & recharge')} onBack={() => navigation.goBack()}>
      <Band g="teal" eyebrow="Bharat BillPay" title="Pay any bill. Earn Coins." text="Electricity, mobile, DTH and more." />
      {ready ? <Card>{Object.keys(BILLERS).map(c => <ListItem key={c} icon={c === 'Electricity' ? 'bolt' : c === 'Mobile' ? 'phone' : c === 'Water' ? 'drop' : c === 'Broadband' ? 'wifi' : 'receipt'} tone="sky" title={c} onPress={() => navigation.navigate('BillPay', {category: c})} />)}</Card> : <NoBillersYet />}
      {bills.length ? <Section title="Recent bills"><TransactionList items={bills.slice(0, 3)} onPress={id => navigation.navigate('OrderDetails', {id})} /></Section> : null}
      <Card><Text variant="title">Never miss a due date</Text><Text color="muted">Put your bills on Auto KAMALO and earn every month.</Text><Button label="Set up Auto KAMALO" onPress={() => navigation.navigate('AutoAdd')} /></Card>
    </ScreenLayout>
  );
};

export const BillPayScreen = ({navigation, route}: ScreenProps<'BillPay'>) => {
  const {category} = route.params;
  const ready = useBillersReady();
  const mobile = category === 'Mobile';
  const [biller, setBiller] = useState<Biller | null>(null);
  const [amount, setAmount] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [num, setNum] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [plans, setPlans] = useState(false);
  const [bill, setBill] = useState<ServerBill | null>(null);
  const [scanning, setScanning] = useState(false);
  const list = (BILLERS[category] ?? []).filter(b => b.name.toLowerCase().includes(q.toLowerCase()));
  const fetchBill = async () => {
    if (num.length < 6) {setError(messages.consumer); return;}
    setBusy(true);
    try {
      const found = await loadBill(biller!.code, num);
      if (!found.bill_id) {throw new Error(messages.billUnpayable);}
      setBill(found); setError(null);
    } catch (e) {setError((e as Error).message);}
    setBusy(false);
  };
  /** The number stays in its field, so the user can check it and correct it. */
  const scanned = (found: ScannedBill) => {
    setScanning(false); setNum(found.ref.toUpperCase());
    setBill(found.bill_id ? found : null); setError(found.bill_id ? null : messages.billUnpayable);
  };
  const billCoins = bill?.coins ?? 0;
  const reset = () => {setBiller(null); setScanning(false); setBill(null); setPlans(false); setNum(''); setError(null); setAmount(''); setAmountError(null);};
  const numberError = mobile ? (isMobile(num) ? null : messages.recharge) : isSubscriberId(num) ? null : messages.subscriber;
  /** Either a plan or any amount. The server works out the price from it. */
  const recharge = (price: number, coins: number, choice: {planPrice: number} | {amount: number}) =>
    navigation.navigate('Payment', {request: {kind: 'bill', title: `${biller!.name} recharge · ${num}`, brand: null, amount: price, coins, server: {purpose: 'recharge', number: num, operator: biller!.code, ...choice}}});
  const rechargeAmount = () => {
    const value = Number(amount);
    if (numberError) {setError(numberError); return;}
    if (!(value > 0)) {setAmountError(messages.amount); return;}
    recharge(value, 0, {amount: value});
  };
  const amountField = <FormField label="Amount" keyboardType="number-pad" maxLength={5} value={amount} error={amountError} onChangeText={v => {setAmount(v.replace(/\D/g, '')); setAmountError(null);}} />;
  return (
    <ScreenLayout title={category} onBack={() => (scanning ? setScanning(false) : biller ? reset() : navigation.goBack())}>
      {!biller ? (
        <>
          <SearchBar placeholder="Search billers" value={q} onChangeText={setQ} />
          {list.length ? <Card>{list.map(b => <ListItem key={b.code} icon="receipt" title={b.name} onPress={() => setBiller(b)} />)}</Card> : !ready ? <NoBillersYet /> : <EmptyState text={BILLERS[category]?.length ? 'No billers match.' : 'No billers are available right now. Please try again later.'} />}
          <Button variant="link" label="All categories" onPress={() => navigation.navigate('Bills')} />
        </>
      ) : (
        <>
          <Card><Row label="Biller" value={biller.name} /><Button variant="link" label="Change biller" onPress={reset} /></Card>
          {biller.payBy === 'recharge' ? (
            plans ? (
              <>
                {PLANS.length ? <Card>{PLANS.map(p => <ListItem key={p.price} icon="phone" tone="sky" title={`${inr(p.price)}${p.popular ? ' · Popular' : ''}`} sub={p.text}
                  onPress={() => recharge(p.price, p.coins ?? 0, {planPrice: p.price})} />)}</Card> : null}
                <Card><Text variant="title">Recharge with any amount</Text>{amountField}<Button label="Recharge" onPress={rechargeAmount} /></Card>
              </>
            ) : (
              <>
                <FormField label={mobile ? 'Mobile number' : 'Subscriber ID'} keyboardType="number-pad" maxLength={mobile ? 10 : 15} value={num} error={error} onChangeText={v => {setNum(v.replace(/\D/g, '')); setError(null);}} />
                {mobile ? <Button label="See plans" onPress={() => (numberError ? setError(numberError) : setPlans(true))} /> : <>{amountField}<Button label="Recharge" onPress={rechargeAmount} /></>}
              </>
            )
          ) : scanning ? (
            <BillScan billerCode={biller.code} onScanned={scanned} onClose={() => setScanning(false)} />
          ) : (
            <>
              <FormField label={category === 'FASTag' ? 'Vehicle number' : category === 'Insurance' ? 'Policy number' : 'Consumer number'} autoCapitalize="characters" value={num} error={error}
                onChangeText={v => {setNum(v.toUpperCase()); setError(null); setBill(null);}} />
              {bill ? (
                <Card>
                  <Text variant="small" color="muted">Check the number and the name before you pay.</Text>
                  <Row label="Customer" value={bill.customer} /><Row label="Due date" value={fmtDate(Date.now() + bill.due_in_days * DAY)} /><Row label="Amount" value={inr(bill.amount)} />
                  {billCoins ? <Text color="copperHi">You will earn {fmt(billCoins)} Coins</Text> : null}
                  <Button label={`PAY ${inr(bill.amount)}`} onPress={() => navigation.navigate('Payment', {request: {kind: 'bill', title: `${category} bill · ${biller.name}`, brand: null, amount: bill.amount, coins: billCoins, server: {purpose: 'bill', bill_id: bill.bill_id}}})} />
                  <Button variant="link" label="Auto-pay this bill every month" onPress={() => navigation.navigate('AutoApprove', {purpose: category, amount: bill.amount})} />
                </Card>
              ) : (
                <>
                  <Button label="Fetch bill" loading={busy} onPress={fetchBill} />
                  <Button variant="ghost" icon="scan" label="Scan bill" disabled={busy} onPress={() => {setError(null); setScanning(true);}} />
                </>
              )}
            </>
          )}
        </>
      )}
    </ScreenLayout>
  );
};
