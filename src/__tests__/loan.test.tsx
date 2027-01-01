import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {store} from '../app/store';
import {DateTimeField} from '../components/organisms/DateTimePicker';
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
const base = {id: 'LN-1', loan_type: 'Home loan', occupation: 'Service', amount: 300000, tenure: 60, emi: 6227, rate: 9, approved_amount: null as number | null, status: 'Applied', verification: 'unpaid', applied_at: '2026-12-29T09:15:22.010Z', note: 'n'};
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
const slide = async (tree: Tree, value: number) => {await act(async () => {tree.root.findAll(n => n.props.label === 'Loan amount' && typeof n.props.onChange === 'function').pop()!.props.onChange(value);}); await flush();};
const fillLoan = async (tree: Tree) => {
  await pick(tree, 'Service'); await type(tree, 'Monthly income', '45000'); await press(tree, 'Goa');
  await pick(tree, 'Home loan'); await slide(tree, 300000); await pick(tree, '60 months'); await press(tree, 'View lenders'); await press(tree, 'Continue');
};
const posts = () => server.seen.filter(c => c.method === 'POST' && c.path === PATH);
const route = () => navigationRef.getCurrentRoute()?.name;

beforeAll(() => {jest.useFakeTimers(); setTokenProvider(() => store.getState().auth.token); setFetch(server.fetch);});
beforeEach(() => {server.seen.length = 0; mine = []; submitReply = [201, {...base, fee: {amount: 10, coins_back: 1000}}];});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

it('checks each step and submits, without asking for the fee', async () => {
  const tree = await mount();
  await open('Loan');
  // The profile has everything, so nothing personal is asked.
  ['Complete your profile', 'Full name', 'Email'].forEach(x => expect(textOf(tree)).not.toContain(x));
  const wrong = async (message: string) => {await press(tree, 'View lenders'); expect(textOf(tree)).toContain(message);};
  await wrong('Choose your occupation'); await pick(tree, 'Service');
  await wrong('Enter your monthly income'); await type(tree, 'Monthly income', '0');
  await wrong('Enter your monthly income'); await type(tree, 'Monthly income', '45000');
  await wrong('Choose a state from the list'); await type(tree, 'State', 'go'); await press(tree, 'Goa');
  await wrong('Choose a loan type'); await pick(tree, 'Personal loan');
  expect(textOf(tree)).toContain('From ₹10,000 to ₹5,00,000');
  await pick(tree, 'Home loan');
  // The slider starts at the least amount of this loan type.
  expect(textOf(tree)).toContain('₹2,00,000 | From ₹2,00,000 to ₹9,00,000');
  await wrong('Choose a tenure');
  await slide(tree, 300000); await pick(tree, '60 months'); await press(tree, 'View lenders');
  expect(textOf(tree)).toContain('Any partner lender');
  // Nothing was sent yet, and Back keeps the answers.
  expect(posts()).toHaveLength(0);
  await back();
  expect(textOf(tree)).toContain('₹3,00,000');
  await press(tree, 'View lenders'); await press(tree, 'Continue');
  expect(textOf(tree)).not.toContain('goes only to');

  await type(tree, 'Purpose of the loan', 'Repairs');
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
    loan_type: 'Home loan', occupation: 'Service', amount: 300000, tenure: 60, monthly_income: 45000, state: 'Goa', purpose: 'Repairs',
    consent: true, account_number: '123456789012', ifsc: 'HDFC0001234',
  }]);
  expect(route()).toBe('LoanDetails');
  expect(JSON.stringify(store.getState())).not.toContain('123456789012');
  // The server still offers the fee, but the app does not show it.
  expect(textOf(tree)).not.toContain('Pay ₹');
  expect(textOf(tree)).not.toContain('Paying the fee');
  act(() => {tree.unmount();});
});

it('asks only for what the profile lacks, and saves it there', async () => {
  const answer = server.answers['GET /v1/lending/application-form'];
  const [, form] = answer(undefined) as [number, object];
  let missing = ['email', 'dob', 'gender'];
  let reply: [number, unknown, string?] = [422, {}, 'You must be 18 or older'];
  server.answers['GET /v1/lending/application-form'] = () => [200, {...form, missing}];
  server.answers['PUT /v1/profile'] = () => {if (reply[0] === 200) {missing = [];} return reply;};
  const puts = () => server.seen.filter(c => c.method === 'PUT').map(c => c.body);
  const tree = await mount();
  await open('Loan');
  expect(textOf(tree)).toContain('Complete your profile');
  expect(textOf(tree)).not.toContain('Full name');
  await press(tree, 'View lenders');
  expect(textOf(tree)).toContain('Complete your profile first');
  await type(tree, 'Email', 'raman'); await press(tree, 'Save');
  expect(puts()).toHaveLength(0);
  await type(tree, 'Email', 'raman@example.com');
  await act(async () => {tree.root.findByType(DateTimeField).props.onChange(new Date(1995, 5, 15));});
  await pick(tree, 'Male');
  await press(tree, 'View lenders');
  expect(textOf(tree)).toContain('Save your profile details first');
  await press(tree, 'Save');
  expect(textOf(tree)).toContain('You must be 18 or older');
  reply = [200, {}];
  await press(tree, 'Save');
  expect(puts().pop()).toEqual({email: 'raman@example.com', dob: '1995-06-15', gender: 'Male'});
  expect(textOf(tree)).not.toContain('Complete your profile');
  expect(store.getState().auth).toMatchObject({email: 'raman@example.com', dob: '1995-06-15', gender: 'Male'});
  await fillLoan(tree);
  expect(textOf(tree)).toContain('Submit application');
  server.answers['GET /v1/lending/application-form'] = answer;
  act(() => {tree.unmount();});
});

it('lets the user apply without a date of birth or a gender', async () => {
  const answer = server.answers['GET /v1/lending/application-form'];
  const [, form] = answer(undefined) as [number, object];
  server.answers['GET /v1/lending/application-form'] = () => [200, {...form, missing: ['dob', 'gender']}];
  const tree = await mount();
  await open('Loan');
  await fillLoan(tree);
  expect(textOf(tree)).toContain('Submit application');
  server.answers['GET /v1/lending/application-form'] = answer;
  act(() => {tree.unmount();});
});

it('saves the date of birth and gender from the profile, and shows a refusal', async () => {
  const tree = await mount();
  await act(async () => {store.dispatch({type: 'auth/patchProfile', payload: {name: 'Test User', email: 'test@example.com', dob: '', gender: ''}});});
  await open('PersonalDetails');
  await act(async () => {tree.root.findByType(DateTimeField).props.onChange(new Date(1995, 5, 15));});
  await pick(tree, 'Female');
  server.answers['PUT /v1/profile'] = () => [409, {}, 'The date of birth cannot be changed after KYC'];
  await press(tree, 'Save');
  expect(route()).toBe('PersonalDetails');
  expect(textOf(tree)).toContain('cannot be changed after KYC');
  server.answers['PUT /v1/profile'] = () => [200, {}];
  await press(tree, 'Save');
  expect(server.seen.filter(c => c.method === 'PUT').pop()!.body).toEqual({dob: '1995-06-15', gender: 'Female'});
  expect(route()).not.toBe('PersonalDetails');
  act(() => {tree.unmount();});
});

it('shows the short name of a loan type, and hides a tenure and an EMI of 0', async () => {
  const answer = server.answers['GET /v1/lending/application-form'];
  const [, form] = answer(undefined) as [number, {loan_types: string[]; products: object[]}];
  server.answers['GET /v1/lending/application-form'] = () => [200, {...form, loan_types: [...form.loan_types, 'Loan against property'], products: [...form.products, {loan_type: 'Loan against property', min_amount: 100000, max_amount: 900000, tenures: [60]}]}];
  submitReply = [201, {...base, loan_type: 'Loan against property', tenure: 0, emi: 0, lender: null}];
  const tree = await mount();
  await open('Loan');
  server.answers['GET /v1/lending/application-form'] = answer;
  await fillLoan(tree); await back(); await back();
  await pick(tree, 'LAP'); await pick(tree, '60 months'); await press(tree, 'View lenders'); await press(tree, 'Continue');
  await press(tree, 'I agree to share my application.'); await press(tree, 'Submit application');
  expect(posts()[0].body).toMatchObject({loan_type: 'Loan against property', amount: 100000});
  const parts = textOf(tree).split(' | ');
  expect(parts).toContain('LAP');
  ['Tenure', 'EMI (indicative)', 'Loan against property'].forEach(x => expect(parts).not.toContain(x));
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
  await fillLoan(tree);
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
  await fillLoan(tree);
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
