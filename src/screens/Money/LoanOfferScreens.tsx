import {useFocusEffect} from '@react-navigation/native';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Linking, StyleSheet, View} from 'react-native';
import {Badge, Button, Text} from '../../components/atoms';
import {Card, ErrorState, ListItem, Row, Section, Skeleton} from '../../components/molecules';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {getLoanOffer, getLoanOffers, tapLoanOffer} from '../../features/loans/api';
import {LoanOffer} from '../../features/loans/types';
import {useToast} from '../../hooks';
import type {ScreenProps} from '../../navigation/types';
import {ApiError} from '../../services/apiClient';
import {size, space} from '../../theme';
import {inr, money, months} from '../../utils/format';
import {messages} from '../../utils/validators';

const PAGE = 10;
const MAX_FEATURES = 4;

type Num = number | null | undefined;
const has = (n: Num): n is number => typeof n === 'number';
/** "a to b", or the one side that is given. Null when there is nothing to show. */
const span = (from: Num, to: Num, write: (n: number) => string, unit = ''): string | null =>
  has(from) && has(to) ? (from === to ? `${write(from)}${unit}` : `${write(from)} to ${write(to)}${unit}`)
    : has(from) ? `From ${write(from)}${unit}` : has(to) ? `Up to ${write(to)}${unit}` : null;
const pct = (n: number) => `${n}%`;
const cost = (type: string | null | undefined, value: Num, ofPercent = ''): string | null =>
  !has(value) ? null : type === 'percent' ? `${pct(value)}${ofPercent}` : money(value);
const processingFee = (o: LoanOffer): string | null => {
  const fee = cost(o.fee_type, o.fee_value);
  const limits = o.fee_type === 'percent' ? span(o.fee_min, o.fee_max, inr) : null;
  return fee && limits ? `${fee} · ${limits}` : fee;
};
/** Each part between the dots is translated by itself. */
const listed = (list: string[] | null | undefined) => list?.join(' · ');

/** A live offer always has these. One without them is a mistake in the data, and nobody could apply through it. */
const isComplete = (o: LoanOffer): boolean =>
  !!o.lender?.name && !!o.occupations?.length && !!o.states?.length && !!o.tenures?.length && has(o.amount_min) && has(o.amount_max);
const kfsOf = (o: LoanOffer): string | null => (o.kfs_url?.startsWith('https://') ? o.kfs_url : null);

/** Leaves out what the lender did not fill in. */
const Rows = ({items}: {items: [string, string | null | undefined][]}) => <>{items.map(([label, value]) => (value ? <Row key={label} label={label} value={value} /> : null))}</>;

const OfferCard = ({o, onPress}: {o: LoanOffer; onPress: () => void}) => (
  <Card onPress={onPress}>
    <View style={styles.head}>
      <View style={styles.grow}>
        <Text variant="title">{o.title}</Text>
        <Text raw variant="small" color="muted">{o.lender.name}</Text>
      </View>
      {o.tag ? <Badge label={o.tag} tone="copper" /> : null}
    </View>
    <Text variant="bodyBold" color="copperHi">{`from ${o.rate_min}% a year`}</Text>
    <Rows items={[['APR', span(o.apr_from, o.apr_to, pct)], ['Loan amount', span(o.amount_min, o.amount_max, inr)]]} />
    {o.features?.slice(0, MAX_FEATURES).map(x => <Text key={x} variant="small" color="muted">{`• ${x}`}</Text>)}
  </Card>
);

/** The offers on the loans home. Without any, or when they cannot be read, the section is not there. */
export const LoanOffers = ({onOpen}: {onOpen: (id: string) => void}) => {
  const [offers, setOffers] = useState<LoanOffer[]>([]);
  const [shown, setShown] = useState(PAGE);
  const opened = useRef(false);
  // Reads again each time the screen comes back into view, so an offer that ended goes away.
  useFocusEffect(useCallback(() => {
    let here = true;
    opened.current = false;
    getLoanOffers().then(list => {if (here) {setOffers(Array.isArray(list) ? list.filter(isComplete) : []);}}, () => {if (here) {setOffers([]);}});
    return () => {here = false;};
  }, []));
  const open = (id: string) => {
    // A quick second tap must not count twice.
    if (opened.current) {return;}
    opened.current = true;
    tapLoanOffer(id);
    onOpen(id);
  };
  if (!offers.length) {return null;}
  return (
    <Section title="Offers for you">
      {offers.slice(0, shown).map(o => <OfferCard key={o.id} o={o} onPress={() => open(o.id)} />)}
      {offers.length > shown ? <Button variant="ghost" label="Show more offers" onPress={() => setShown(shown + PAGE)} /> : null}
    </Section>
  );
};

export const LoanOfferScreen = ({navigation, route}: ScreenProps<'LoanOffer'>) => {
  const {id} = route.params;
  const toast = useToast();
  const [o, setOffer] = useState<LoanOffer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const here = useRef(true);
  useEffect(() => {here.current = true; return () => {here.current = false;};}, []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const offer = await getLoanOffer(id);
      if (here.current) {setOffer(offer);}
    } catch (e) {
      // The user may have gone back already. Going back once more would close another screen.
      if (!here.current) {return;}
      const message = (e as Error).message || messages.unknown;
      if (e instanceof ApiError && e.status === 409) {toast(message); navigation.goBack(); return;}
      setError(message);
    }
  }, [id, navigation, toast]);
  useEffect(() => {load();}, [load]);

  if (!o) {
    return (
      <ScreenLayout title="Loan offer" onBack={() => navigation.goBack()}>
        {error ? <ErrorState title="Could not load this offer" text={error} onRetry={load} /> : <><Skeleton height={size.hero} /><Skeleton height={size.hero} /></>}
      </ScreenLayout>
    );
  }

  const kfs = kfsOf(o);
  const ready = !!kfs && isComplete(o);
  const x = o.example;
  return (
    <ScreenLayout title="Loan offer" onBack={() => navigation.goBack()}>
      <Card>
        <Text variant="h3">{o.title}</Text>
        <Rows items={[['Lender', o.lender?.name], ['RBI registration number', o.lender?.rbi_registration], ['Loan type', o.loan_type],
          ['Loan amount', span(o.amount_min, o.amount_max, inr)], ['Tenure', listed(o.tenures?.map(months))]]} />
      </Card>
      <Card>
        <Text variant="title">Cost of the loan</Text>
        <Rows items={[['Rate type', o.interest_type], ['Benchmark', o.interest_type === 'Floating' ? o.benchmark : null], ['Interest method', o.method],
          ['Interest rate', span(o.rate_min, o.rate_max, pct, ' a year')], ['APR', span(o.apr_from, o.apr_to, pct)]]} />
      </Card>
      {x ? (
        <Card>
          <Text variant="title">Example</Text>
          <Rows items={[['Loan amount', inr(x.amount)], ['Tenure', months(x.tenure)], ['Interest rate', `${x.rate}% a year`], ['EMI', inr(x.emi)],
            ['Processing fee', has(x.fee) ? money(x.fee) : null], ['APR', has(x.apr) ? pct(x.apr) : null]]} />
        </Card>
      ) : null}
      <Card>
        <Text variant="title">Charges</Text>
        <Rows items={[['Processing fee', processingFee(o)], ['Document charge', has(o.doc_charge) ? money(o.doc_charge) : null],
          ['Prepayment allowed', o.prepay_after ? `After ${o.prepay_after} EMI${o.prepay_after === 1 ? '' : 's'}` : null],
          ['Prepayment charge', has(o.prepay_charge) ? `${pct(o.prepay_charge)} of the amount prepaid` : null], ['Penal charge', cost(o.penal_type, o.penal_value, ' of the overdue EMI')],
          ['Bounce charge', has(o.bounce_charge) ? money(o.bounce_charge) : null]]} />
      </Card>
      <Card>
        <Text variant="title">Who can apply</Text>
        <Text variant="small" color="muted">These are the lender's conditions for this offer.</Text>
        <Rows items={[['Age', span(o.age_min, o.age_max, String, ' years')], ['Minimum monthly income', has(o.min_income) ? inr(o.min_income) : null],
          ['CIBIL score', has(o.min_cibil) ? `${o.min_cibil} or more` : null], ['Occupation', listed(o.occupations)], ['States', listed(o.states)],
          ['Documents', listed(o.documents)], ['Collateral', o.collateral]]} />
      </Card>
      <Card>
        {kfs ? <ListItem icon="receipt" tone="sky" title="Key Fact Statement" sub="All terms and charges of this loan" onPress={() => {Linking.openURL(kfs).catch(() => toast('Could not open the link'));}} /> : null}
        <Rows items={[['Cooling-off period', has(o.cooling_days) ? `${o.cooling_days} day${o.cooling_days === 1 ? '' : 's'}` : null]]} />
        {ready ? null : <Text color="warn">{kfs ? 'Some details of this offer are missing, so you cannot apply right now.' : 'The Key Fact Statement is missing, so you cannot apply right now.'}</Text>}
      </Card>
      <Button label="Apply" disabled={!ready} onPress={() => navigation.navigate('Loan', {offer: o})} />
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  head: {flexDirection: 'row', alignItems: 'flex-start', gap: space.md},
  grow: {flex: 1, gap: space.xxs},
});
