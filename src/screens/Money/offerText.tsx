import React from 'react';
import {Row} from '../../components/molecules';
import {LoanOffer} from '../../features/loans/types';
import {inr, money} from '../../utils/format';

export const MAX_FEATURES = 4;

type Num = number | null | undefined;
export const has = (n: Num): n is number => typeof n === 'number';
/** "a to b", or the one side that is given. Null when there is nothing to show. */
export const span = (from: Num, to: Num, write: (n: number) => string, unit = ''): string | null =>
  has(from) && has(to) ? (from === to ? `${write(from)}${unit}` : `${write(from)} to ${write(to)}${unit}`)
    : has(from) ? `From ${write(from)}${unit}` : has(to) ? `Up to ${write(to)}${unit}` : null;
export const pct = (n: number) => `${n}%`;
export const cost = (type: string | null | undefined, value: Num, ofPercent = ''): string | null =>
  !has(value) ? null : type === 'percent' ? `${pct(value)}${ofPercent}` : money(value);
export const processingFee = (o: LoanOffer): string | null => {
  const fee = cost(o.fee_type, o.fee_value);
  const limits = o.fee_type === 'percent' ? span(o.fee_min, o.fee_max, inr) : null;
  return fee && limits ? `${fee} · ${limits}` : fee;
};
/** Each part between the dots is translated by itself. */
export const listed = (list: string[] | null | undefined) => list?.join(' · ');

/** A live offer always has these. One without them is a mistake in the data, and nobody could apply through it. */
export const isComplete = (o: LoanOffer): boolean =>
  !!o.lender?.name && !!o.occupations?.length && !!o.states?.length && !!o.tenures?.length && has(o.amount_min) && has(o.amount_max);
export const kfsOf = (o: LoanOffer): string | null => (o.kfs_url?.startsWith('https://') ? o.kfs_url : null);

/** Leaves out what the lender did not fill in. */
export const Rows = ({items}: {items: [string, string | null | undefined][]}) => <>{items.map(([label, value]) => (value ? <Row key={label} label={label} value={value} /> : null))}</>;
