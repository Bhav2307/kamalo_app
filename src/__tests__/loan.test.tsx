import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {store} from '../app/store';
import {loadHome} from '../features/home/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {createBackend} from '../../jest/backend';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const flush = async () => {await act(async () => {await jest.advanceTimersByTimeAsync(100);});};
const textOf = (tree: Tree) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const press = async (tree: Tree, label: string) => {
  const hits = tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
  await act(async () => {hits[hits.length - 1].props.onPress({});});
  await flush();
};
const type = async (tree: Tree, label: string, value: string) => {
  const hits = tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function');
  await act(async () => {hits[hits.length - 1].props.onChangeText(value);});
  await flush();
};
const back = async () => {await act(async () => {navigationRef.goBack();}); await flush();};

const server = createBackend();
const PATH = '/v1/lending/loan-applications';
const base = {id: 'LN-1', loan_type: 'Home loan', occupation: 'Salaried', amount: 300000, tenure: 60, emi: 6227, rate: 9, approved_amount: null as number | null, status: 'Applied', verification: 'unpaid', applied_at: '2026-12-29T09:15:22.010Z', note: 'n'};
let mine: object[] = [];
let submitReply: [number, unknown, string?] = [201, {}];
server.answers[`POST ${PATH}`] = () => {if (submitReply[0] < 300) {mine = [submitReply[1] as object];} return submitReply;};
server.answers[`GET ${PATH}`] = () => [200, mine];
server.answers[`GET ${PATH}/LN-1`] = () => [200, mine[0]];

const mount = async (): Promise<Tree> => {
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await act(async () => {await store.dispatch(loadHome()); await store.dispatch(syncFromServer());});
  let tree!: Tree;
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  return tree;
};
const open = async (name: string, params?: object) => {await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);}); await flush();};
const pick = async (tree: Tree, label: string) => {
  const hits = tree.root.findAll(n => n.props.label === label && typeof n.props.onPress === 'function');
  await act(async () => {hits[hits.length - 1].props.onPress();});
  await flush();
};
const fillLoan = async (tree: Tree) => {
  await pick(tree, 'Home loan'); await pick(tree, 'Salaried'); await type(tree, 'Loan amount', '300000'); await pick(tree, '60 months'); await press(tree, 'Continue');
};
const fillPerson = async (tree: Tree) => {
  await type(tree, 'Full name', 'Test User'); await type(tree, 'Email', 'test@example.com'); await type(tree, 'Monthly income', '45000'); await type(tree, 'Purpose of the loan', 'Repairs');
};
const posts = () => server.seen.filter(c => c.method === 'POST' && c.path === PATH);
const route = () => navigationRef.getCurrentRoute()?.name;

beforeAll(() => {jest.useFakeTimers(); setTokenProvider(() => store.getState().auth.token); setFetch(server.fetch);});
beforeEach(() => {server.seen.length = 0; mine = []; submitReply = [201, {...base, fee: {amount: 10, coins_back: 1000}}];});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

it('checks the form and submits it, without asking for the fee', async () => {
  const tree = await mount();
  await open('Loan');
  await pick(tree, 'Personal loan');
  expect(textOf(tree)).toContain('From ₹10,000 to ₹5,00,000');
  await type(tree, 'Loan amount', '50000');
  await pick(tree, 'Home loan');
  expect(textOf(tree)).toContain('From ₹2,00,000 to ₹9,00,000');
  await pick(tree, 'Salaried');
  await press(tree, 'Continue');
  // The amount for the other loan type was cleared.
  expect(textOf(tree)).toContain('Enter an amount from ₹2,00,000 to ₹9,00,000');
  await fillLoan(tree);

  await back();
  expect(route()).toBe('Loan');
  expect(textOf(tree)).toContain('Loan type');
  await press(tree, 'Continue');

  await fillPerson(tree);
  await type(tree, 'State', 'g');
  await press(tree, 'Submit application');
  expect(textOf(tree)).toContain('Choose a state from the list');
  await press(tree, 'Goa');
  await type(tree, 'Account number', '123456789012');
  await press(tree, 'Submit application');
  expect(textOf(tree)).toContain('IFSC looks like');
  await type(tree, 'IFSC', 'hdfc0001234');
  await press(tree, 'Submit application');
  expect(textOf(tree)).toContain('Please give consent');
  expect(posts()).toHaveLength(0);
  await press(tree, 'I agree to share my application.');
  await press(tree, 'Submit application');
  expect(posts().map(c => c.body)).toEqual([{
    loan_type: 'Home loan', occupation: 'Salaried', amount: 300000, tenure: 60, name: 'Test User', email: 'test@example.com', monthly_income: 45000, purpose: 'Repairs',
    consent: true, state: 'Goa', account_number: '123456789012', ifsc: 'HDFC0001234',
  }]);
  expect(route()).toBe('LoanDetails');
  expect(JSON.stringify(store.getState())).not.toContain('123456789012');
  // The server still offers the fee, but the app does not show it.
  expect(textOf(tree)).not.toContain('Pay ₹');
  expect(textOf(tree)).not.toContain('Paying the fee');
  act(() => {tree.unmount();});
});

it('picks a method that can pay when the wallet holds too little', async () => {
  const tree = await mount();
  server.answers['POST /v1/payments/quote'] = () => [200, {amount: 10, total: 10, coins_to_earn: 1000, wallet: {active: true, balance: 5}, methods: [{id: 'wallet', label: 'KAMALO Wallet'}, {id: 'upi', label: 'UPI'}]}];
  await open('Payment', {request: {kind: 'loan', title: 'Loan application fee', brand: null, amount: 10, coins: 1000, noCoins: true, server: {purpose: 'loan_fee', application: 'LN-1'}}});
  expect(route()).toBe('Payment');
  expect(textOf(tree)).toContain('Not enough wallet balance');
  await press(tree, 'PAY ₹10');
  await flush();
  const intent = server.seen.find(c => c.path === '/v1/payments/intents')!.body;
  // The wallet comes first in the list but holds too little.
  expect(intent).toMatchObject({purpose: 'loan_fee', application: 'LN-1', method: 'upi', use_coins: false});
  expect(intent.request_id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4/);
  act(() => {tree.unmount();});
});

it('goes to My loans when an application for this loan type is already open', async () => {
  submitReply = [409, {}, 'You already have an open application'];
  mine = [{...base, status: 'Approved', approved_amount: 250000}, {...base, id: 'LN-2', status: 'Rejected'}];
  const tree = await mount();
  await open('Loan');
  await fillLoan(tree); await fillPerson(tree);
  await press(tree, 'I agree to share my application.');
  await press(tree, 'Submit application');
  expect(route()).toBe('MyLoans');
  expect(store.getState().notifications.toast).toContain('You already have an open application');
  const text = textOf(tree);
  ['₹2,50,000', 'Pending', 'Approved', 'Not approved'].forEach(x => expect(text).toContain(x));
  // The progress ends at Approved, and the status has no line of explanation.
  ['Disbursed', 'Your loan is approved', 'Your application was not approved'].forEach(x => expect(text).not.toContain(x));
  expect(text).not.toContain('Pay ₹');
  act(() => {tree.unmount();});
});

it('shows a loan that was paid out with a label instead of the progress', async () => {
  mine = [{...base, status: 'Disbursed', approved_amount: 250000}];
  const tree = await mount();
  await open('MyLoans');
  const text = textOf(tree);
  expect(text).toContain('Disbursed');
  expect(text).not.toContain('Under review');
  act(() => {tree.unmount();});
});

it('keeps the form and shows the message when the server refuses it', async () => {
  submitReply = [422, {}, 'Income is too low'];
  const tree = await mount();
  await open('Loan');
  await fillLoan(tree); await fillPerson(tree);
  await press(tree, 'I agree to share my application.');
  await press(tree, 'Submit application');
  expect(route()).toBe('Loan');
  expect(textOf(tree)).toContain('Income is too low');
  act(() => {tree.unmount();});
});

it('opens My loans with state saved by an older version', async () => {
  const tree = await mount();
  await act(async () => {store.dispatch({type: 'app/hydrate', payload: {loans: {items: []}, auth: store.getState().auth}});});
  await open('MyLoans');
  expect(textOf(tree)).toContain('You have not applied for a loan yet.');
  act(() => {tree.unmount();});
});
