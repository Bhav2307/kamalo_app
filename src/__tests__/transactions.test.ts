import {selectCardLine} from '../features/card/selectors';
import {isOrder} from '../features/orders/selectors';
import {toTransaction} from '../features/sync/mappers';
import {getTransactions} from '../features/sync/api';
import {setFetch} from '../services/apiClient';
import type {RootState} from '../app/store';

const row = (kind: string) => ({id: 'T', kind, title: 'x', brand: null, amount: 100, coins: 0, status: 'success', method: 'UPI', at: '2026-12-29T12:00:00Z'});

it('asks the server for every payment, not only for shop orders', async () => {
  const paths: string[] = [];
  setFetch(async url => {paths.push(url.replace(/^https?:\/\/[^/]+/, '')); return {ok: true, status: 200, json: async () => ({items: [row('merchant')], total_paid: 100, coins_earned: 0})};});
  const got = await getTransactions();
  setFetch(null);
  expect(got).toHaveLength(1);
  expect(paths).toEqual(['/v1/orders/transactions?limit=100']);
});
it('counts store and UPI payments as orders, and wallet top-ups not', () => {
  expect(['merchant', 'upi', 'giftcard', 'bill', 'offer'].map(k => isOrder(toTransaction(row(k))))).toEqual([true, true, true, true, true]);
  expect(toTransaction(row('upi')).kind).toBe('merchant');
  expect(['wallet', 'topup', 'loan'].map(k => isOrder(toTransaction(row(k))))).toEqual([false, false, false]);
});
it('says in the menu which card the user has', () => {
  const state = (card: object | null) => ({card: {home: {registered: true, card}}}) as unknown as RootState;
  expect(selectCardLine(state({status: 'ACTIVE', last4: '0002'}))).toBe('Active · •••• 0002');
  expect(selectCardLine(state(null))).toBe('Get your card');
});
