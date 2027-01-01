import {useIsFocused} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Badge, Button, Icon, Slider, Text} from '../../components/atoms';
import {Card, ChipRow, Skeleton} from '../../components/molecules';
import {getLoanLenders, getLoanOffers} from '../../features/loans/api';
import {LoanLender, LoanOffer} from '../../features/loans/types';
import {size, space} from '../../theme';
import {inr, months} from '../../utils/format';
import {isComplete, listed, MAX_FEATURES, pct, processingFee, Rows, span} from './offerText';

/** Who the application goes to. */
export type Choice = {type: 'any'} | {type: 'lender'; lender: LoanLender} | {type: 'offer'; offer: LoanOffer};
export const ANY: Choice = {type: 'any'};
export const fitsOffer = (o: LoanOffer, amount: number, tenure: number): boolean => amount >= o.amount_min && amount <= o.amount_max && o.tenures.includes(tenure);

const same = (a?: string | null, b?: string | null) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
/** An offer does not carry the ID of its lender, so the name and the RBI number tell. */
const isFrom = (o: LoanOffer, l: LoanLender) => same(o.lender.name, l.name) && same(o.lender.rbi_registration, l.rbi_registration);

export interface Asked {loanType: string; state: string; occupation: string; income: number}
/** Reads both lists while the step is on screen, and again when the user comes back to it, so that what ended goes away. */
export const useChoices = ({loanType, state, occupation, income}: Asked, shown: boolean) => {
  const active = useIsFocused() && shown;
  const [lenders, setLenders] = useState<LoanLender[] | null>(null);
  const [offers, setOffers] = useState<LoanOffer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [turn, setTurn] = useState(0);
  const last = useRef('');
  useEffect(() => {
    if (!active) {return;}
    let here = true;
    const key = JSON.stringify([loanType, state, occupation, income]);
    // Lists for other answers must not stay on screen. The same lists are only refreshed.
    if (key !== last.current) {setLenders(null); setOffers(null);}
    last.current = key;
    setFailed(false);
    const fail = () => {if (here) {setFailed(true);}};
    getLoanLenders(loanType, state).then(x => {if (here) {setLenders(x);}}, fail);
    getLoanOffers({loan_type: loanType, state, occupation, monthly_income: income}).then(x => {if (here) {setOffers(Array.isArray(x) ? x.filter(isComplete) : []);}}, fail);
    return () => {here = false;};
  }, [active, loanType, state, occupation, income, turn]);
  return {lenders, offers, failed, reload: () => setTurn(n => n + 1)};
};

const Head = ({title, sub, tag, on}: {title: string; sub?: string; tag?: string | null; on: boolean}) => (
  <View style={styles.head}>
    <View style={styles.grow}><Text variant="title">{title}</Text>{sub ? <Text variant="small" color="muted">{sub}</Text> : null}</View>
    {tag ? <Badge label={tag} tone="copper" /> : null}
    {on ? <Icon name="check" color="good" size={size.icon} /> : null}
  </View>
);

const OfferChoice = ({o, on, amount, tenure, onOpen, onFit}: {o: LoanOffer; on: boolean; amount: number; tenure: number; onOpen: () => void; onFit: (amount: number, tenure: number) => void}) => {
  const fits = fitsOffer(o, amount, tenure);
  const [editing, setEditing] = useState(false);
  const [newAmount, setAmount] = useState(Math.max(o.amount_min, Math.min(o.amount_max, amount)));
  const [newTenure, setTenure] = useState(o.tenures.includes(tenure) ? tenure : 0);
  return (
    <Card onPress={fits ? onOpen : undefined}>
      <Head title={o.lender.name} sub={o.title} tag={o.tag} on={on} />
      <Rows items={[['Interest rate', span(o.rate_min, o.rate_max, pct, ' a year')], ['APR', span(o.apr_from, o.apr_to, pct)], ['Loan amount', span(o.amount_min, o.amount_max, inr)],
        ['Tenure', listed(o.tenures.map(months))], ['Processing fee', processingFee(o)]]} />
      {o.features?.slice(0, MAX_FEATURES).map(x => <Text key={x} variant="small" color="muted">{`• ${x}`}</Text>)}
      {fits ? null : !editing ? <Button small variant="ghost" label="Change amount or tenure" onPress={() => setEditing(true)} /> : (
        <>
          <Text variant="stat">{inr(newAmount)}</Text>
          <Slider label={`Loan amount for ${o.title}`} value={newAmount} min={o.amount_min} max={o.amount_max} onChange={setAmount} />
          <ChipRow scroll={false} options={o.tenures.map(months)} value={newTenure ? months(newTenure) : ''} onChange={v => setTenure(parseInt(v, 10))} />
          <Button small label="Use these" disabled={!newTenure} onPress={() => {setEditing(false); onFit(newAmount, newTenure);}} />
        </>
      )}
    </Card>
  );
};

export const LoanChoices = ({found, choice, rate, amount, tenure, onPick, onOpen, onFit}: {
  found: ReturnType<typeof useChoices>; choice: Choice; /** Of the loan type, for a lender that has no offer. */ rate?: number; amount: number; tenure: number;
  onPick: (c: Choice) => void; /** Opens the details of an offer. It is picked there. */ onOpen: (o: LoanOffer) => void; onFit: (amount: number, tenure: number) => void;
}) => {
  const {lenders, offers, failed, reload} = found;
  const waiting = !failed && (!lenders || !offers);
  // Until the offers are known, a lender could still turn out to have one.
  const plain = offers || failed ? (lenders ?? []).filter(l => !offers?.some(o => isFrom(o, l))) : [];
  return (
    <>
      <Card onPress={() => onPick(ANY)}><Head title="Any partner lender" on={choice.type === 'any'} /></Card>
      {failed ? <Card><Text variant="small" color="muted">Could not load all lenders and offers. You can still apply to any partner lender.</Text><Button small variant="ghost" label="Retry" onPress={reload} /></Card> : null}
      {offers?.map(o => <OfferChoice key={o.id} o={o} on={choice.type === 'offer' && choice.offer.id === o.id} amount={amount} tenure={tenure} onOpen={() => onOpen(o)} onFit={onFit} />)}
      {waiting ? <Skeleton height={size.hero} /> : null}
      {plain.map(l => (
        <Card key={l.id} onPress={() => onPick({type: 'lender', lender: l})}>
          <Head title={l.name} sub={[l.type, l.city].filter(Boolean).join(' · ')} on={choice.type === 'lender' && choice.lender.id === l.id} />
          <Rows items={[['RBI registration number', l.rbi_registration]]} />
          {typeof rate === 'number' ? <Text variant="small" color="copperHi">{`Interest from ${rate}% (indicative)`}</Text> : null}
        </Card>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  head: {flexDirection: 'row', alignItems: 'flex-start', gap: space.md},
  grow: {flex: 1, gap: space.xxs},
});
