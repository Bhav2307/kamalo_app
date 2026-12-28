import React, {useState} from 'react';
import {Button, Text} from '../../components/atoms';
import {Band, Card, EmptyState, FormField, ListItem, Row, SearchBar, Section} from '../../components/molecules';
import {TransactionList} from '../../components/organisms/TransactionList';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {BILLERS, PLANS} from '../../data/catalog';
import {selectOrders} from '../../features/orders/selectors';
import {useAppSelector, useT} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {fetchBill as loadBill, ServerBill} from '../../features/bills/api';
import {fmt, fmtDate, inr, randomDigits} from '../../utils/format';
import {env} from '../../services/env';
import {DAY} from '../../utils/rules';
import {isMobile, messages} from '../../utils/validators';

export const BillsScreen = ({navigation}: ScreenProps<'Bills'>) => {
  const t = useT();
  const bills = useAppSelector(selectOrders).filter(x => x.kind === 'bill');
  return (
    <ScreenLayout title={t('Pay bills & recharge')} onBack={() => navigation.goBack()}>
      <Band g="teal" eyebrow="Bharat BillPay" title="Pay any bill. Earn Coins." text="Electricity, mobile, DTH and more." />
      {Object.keys(BILLERS).length ? <Card>{Object.keys(BILLERS).map(c => <ListItem key={c} icon={c === 'Electricity' ? 'bolt' : c === 'Mobile' ? 'phone' : c === 'Water' ? 'drop' : c === 'Broadband' ? 'wifi' : 'receipt'} tone="sky" title={c} onPress={() => navigation.navigate('BillPay', {category: c})} />)}</Card> : <EmptyState text="Billers could not be loaded. Please try again later." />}
      {bills.length ? <Section title="Recent bills"><TransactionList items={bills.slice(0, 3)} onPress={id => navigation.navigate('OrderDetails', {id})} /></Section> : null}
      <Card><Text variant="title">Never miss a due date</Text><Text color="muted">Put your bills on Auto KAMALO and earn every month.</Text><Button label="Set up Auto KAMALO" onPress={() => navigation.navigate('AutoAdd')} /></Card>
    </ScreenLayout>
  );
};

export const BillPayScreen = ({navigation, route}: ScreenProps<'BillPay'>) => {
  const {category} = route.params;
  const mobile = category === 'Mobile';
  const [biller, setBiller] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [num, setNum] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [plans, setPlans] = useState(false);
  const [bill, setBill] = useState<ServerBill | null>(null);
  const list = (BILLERS[category] ?? []).filter(b => b.toLowerCase().includes(q.toLowerCase()));
  const fetchBill = async () => {
    if (num.length < 6) {setError(messages.consumer); return;}
    setBusy(true);
    try {setBill(await loadBill(biller!, num)); setError(null);} catch (e) {setError((e as Error).message);}
    setBusy(false);
  };
  // Only the demo works the Coins out itself. With the server they are shown when it sends them.
  const billCoins = bill ? bill.coins ?? (env.useMock ? Math.round(bill.amount / 2) : 0) : 0;
  const reset = () => {setBiller(null); setBill(null); setPlans(false); setNum(''); setError(null);};
  return (
    <ScreenLayout title={category} onBack={() => (biller ? reset() : navigation.goBack())}>
      {!biller ? (
        <>
          <SearchBar placeholder="Search billers" value={q} onChangeText={setQ} />
          {list.length ? <Card>{list.map(b => <ListItem key={b} icon="receipt" title={b} onPress={() => setBiller(b)} />)}</Card> : <EmptyState text="No billers match." />}
          <Button variant="link" label="All categories" onPress={() => navigation.navigate('Bills')} />
        </>
      ) : (
        <>
          <Card><Row label="Biller" value={biller} /><Button variant="link" label="Change biller" onPress={reset} /></Card>
          {mobile ? (
            plans ? (
              <Card>{PLANS.map(p => <ListItem key={p.price} icon="phone" tone="sky" title={`${inr(p.price)}${p.popular ? ' · Popular' : ''}`} sub={p.text}
                onPress={() => navigation.navigate('Payment', {request: {kind: 'bill', title: `${biller} recharge · ${num}`, brand: 'jio', amount: p.price, coins: p.coins ?? (env.useMock ? p.price : 0), ref: `BBPS${randomDigits(10)}`, server: {purpose: 'recharge', number: num, operatorName: biller, planPrice: p.price}}})} />)}</Card>
            ) : (
              <>
                <FormField label="Mobile number" keyboardType="number-pad" maxLength={10} value={num} error={error} onChangeText={v => {setNum(v.replace(/\D/g, '')); setError(null);}} />
                <Button label="See plans" onPress={() => (isMobile(num) ? setPlans(true) : setError(messages.recharge))} />
              </>
            )
          ) : (
            <>
              <FormField label={category === 'FASTag' ? 'Vehicle number' : category === 'Insurance' ? 'Policy number' : 'Consumer number'} autoCapitalize="characters" value={num} error={error}
                onChangeText={v => {setNum(v.toUpperCase()); setError(null); setBill(null);}} />
              {bill ? (
                <Card>
                  <Row label="Customer" value={bill.customer} /><Row label="Due date" value={fmtDate(Date.now() + bill.due_in_days * DAY)} /><Row label="Amount" value={inr(bill.amount)} />
                  {billCoins ? <Text color="copperHi">You will earn {fmt(billCoins)} Coins</Text> : null}
                  <Button label={`PAY ${inr(bill.amount)}`} onPress={() => navigation.navigate('Payment', {request: {kind: 'bill', title: `${category} bill · ${biller}`, brand: 'ele', amount: bill.amount, coins: billCoins, ref: `BBPS${randomDigits(10)}`, ...(bill.bill_id ? {server: {purpose: 'bill', bill_id: bill.bill_id}} : {})}})} />
                  <Button variant="link" label="Auto-pay this bill every month" onPress={() => navigation.navigate('AutoApprove', {purpose: category, amount: bill.amount})} />
                </Card>
              ) : <Button label="Fetch bill" loading={busy} onPress={fetchBill} />}
            </>
          )}
        </>
      )}
    </ScreenLayout>
  );
};
