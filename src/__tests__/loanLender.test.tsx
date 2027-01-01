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
const last = (tree: Tree, prop: string, label: string, handler: string) => tree.root.findAll(n => n.props[prop] === label && typeof n.props[handler] === 'function').pop()!;
const press = async (tree: Tree, label: string) => {await act(async () => {last(tree, 'accessibilityLabel', label, 'onPress').props.onPress({});}); await flush();};
const pick = async (tree: Tree, label: string) => {await act(async () => {last(tree, 'label', label, 'onPress').props.onPress();}); await flush();};
const type = async (tree: Tree, label: string, value: string) => {await act(async () => {last(tree, 'accessibilityLabel', label, 'onChangeText').props.onChangeText(value);}); await flush();};
const slide = async (tree: Tree, value: number) => {await act(async () => {tree.root.findAll(n => n.props.label === 'Loan amount' && typeof n.props.onChange === 'function').pop()!.props.onChange(value);}); await flush();};
const route = () => navigationRef.getCurrentRoute()?.name;

const server = createBackend();
const PATH = '/v1/lending/loan-applications';
const LENDERS = '/v1/lending/loan-lenders';
const made = {id: 'LN-1', loan_type: 'Home loan', occupation: 'Service', amount: 300000, tenure: 60, emi: 6227, rate: 9, approved_amount: null, status: 'Applied', applied_at: '2026-12-29T09:15:22.010Z', lender: 'Alpha Finance'};
const both = [{id: 'L1', name: 'Alpha Finance', type: 'NBFC', rbi_registration: 'N-13.00000', city: 'Pune'}, {id: 'L2', name: 'Beta Capital', type: 'Bank', rbi_registration: null}];
const offer = {
  id: 'OF1', title: 'Alpha special', tag: '', loan_type: 'Home loan', lender: {name: 'Alpha Finance', rbi_registration: 'N-13.00000'}, interest_type: 'Fixed', rate_min: 11.5, rate_max: 18, apr_from: 12.4, apr_to: 24.1,
  amount_min: 250000, amount_max: 500000, tenures: [60], fee_type: 'percent', fee_value: 1.5, fee_min: 999, fee_max: 10000, occupations: ['Service'], states: ['Goa'], features: ['f1'], kfs_url: 'https://example.com/kfs.pdf',
};
let urls: string[] = [];
let lendersReply: [number, unknown, string?] = [200, both];
let offersReply: [number, unknown, string?] = [200, []];
let offerReply: [number, unknown, string?] = [200, offer];
let submitReply: [number, unknown, string?] = [201, made];
const OFFERS = '/v1/lending/loan-offers';
server.answers[`GET ${LENDERS}`] = () => lendersReply;
server.answers[`GET ${OFFERS}`] = () => offersReply;
server.answers[`GET ${OFFERS}/OF1`] = () => offerReply;
server.answers[`POST ${PATH}`] = () => submitReply;
server.answers[`GET ${PATH}/LN-1`] = () => [200, made];
const posts = () => server.seen.filter(c => c.method === 'POST' && c.path === PATH).map(c => c.body);
const asked = (path: string) => urls.filter(u => u.includes(`${path}?`)).map(u => u.slice(u.indexOf('?')));
const taps = () => server.seen.filter(c => c.path === `${OFFERS}/OF1/tap`);
const back = async () => {await act(async () => {navigationRef.goBack();}); await flush();};
/** Presses the card that holds this text. */
const card = async (tree: Tree, text: string) => {
  let node = tree.root.findAll(n => (n.type as unknown) === 'Text' && [n.props.children].flat().join('') === text)[0];
  while (typeof node.props.onPress !== 'function') {node = node.parent!;}
  await act(async () => {node.props.onPress();});
  await flush();
};
const submit = async (tree: Tree) => {await press(tree, 'Continue'); await press(tree, 'I agree to share my application.'); await press(tree, 'Submit application');};

/** Fills in the first step and opens the list of lenders. */
const toLenders = async (amount = 300000): Promise<Tree> => {
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await act(async () => {await store.dispatch(loadHome()); await store.dispatch(syncFromServer());});
  let tree!: Tree;
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await act(async () => {(navigationRef.navigate as (n: string) => void)('Loan');});
  await flush();
  await pick(tree, 'Service'); await type(tree, 'Monthly income', '45000'); await press(tree, 'Goa');
  await pick(tree, 'Home loan'); await slide(tree, amount); await pick(tree, '60 months'); await press(tree, 'View lenders');
  return tree;
};

beforeAll(() => {
  jest.useFakeTimers(); setTokenProvider(() => store.getState().auth.token);
  setFetch((url, init) => {urls.push(url); return server.fetch(url, init);});
});
beforeEach(() => {server.seen.length = 0; urls = []; lendersReply = [200, both]; offersReply = [200, []]; offerReply = [200, offer]; submitReply = [201, made];});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

it('asks for both lists and sends the chosen lender', async () => {
  const tree = await toLenders();
  expect(asked(LENDERS)).toEqual(['?loan_type=Home%20loan&state=Goa']);
  expect(asked(OFFERS)).toEqual(['?loan_type=Home%20loan&state=Goa&occupation=Service&monthly_income=45000']);
  const parts = textOf(tree).split(' | ');
  // What a lender did not fill in is left out, with its dot.
  ['NBFC · Pune', 'Bank', 'N-13.00000', 'Interest from 9% (indicative)'].forEach(x => expect(parts).toContain(x));
  await card(tree, 'Beta Capital');
  await press(tree, 'Continue');
  expect(textOf(tree)).toContain('Your application goes only to Beta Capital.');
  await press(tree, 'I agree to share my application.'); await press(tree, 'Submit application');
  expect(posts()).toEqual([{lender_id: 'L2', loan_type: 'Home loan', occupation: 'Service', amount: 300000, tenure: 60, monthly_income: 45000, state: 'Goa', consent: true}]);
  expect(route()).toBe('LoanDetails');
  act(() => {tree.unmount();});
});

it('applies to any lender unless one is chosen', async () => {
  const tree = await toLenders();
  await card(tree, 'Alpha Finance'); await card(tree, 'Any partner lender');
  await submit(tree);
  expect(posts()).toHaveLength(1);
  ['lender_id', 'offer_id'].forEach(x => expect(posts()[0]).not.toHaveProperty(x));
  act(() => {tree.unmount();});
});

it('shows a lender with an offer once, and an offer of an unlisted lender too', async () => {
  offersReply = [200, [offer, {...offer, id: 'OF2', title: 'Gamma loan', lender: {name: 'Gamma', rbi_registration: 'N-1'}}]];
  const tree = await toLenders();
  const parts = textOf(tree).split(' | ');
  expect(parts.filter(x => x === 'Alpha Finance')).toHaveLength(1);
  ['Alpha special', 'Gamma loan', 'Beta Capital', '11.5% to 18% a year', '12.4% to 24.1%', '1.5% · ₹999 to ₹10,000', '• f1'].forEach(x => expect(parts).toContain(x));
  expect(parts.filter(x => x.startsWith('Interest from'))).toHaveLength(1);
  act(() => {tree.unmount();});
});

it('applies through an offer that was picked on its details', async () => {
  offersReply = [200, [offer]];
  const tree = await toLenders();
  await card(tree, 'Alpha special');
  expect(route()).toBe('LoanOffer');
  expect(taps()).toHaveLength(1);
  await press(tree, 'Apply');
  expect(route()).toBe('Loan');
  expect(textOf(tree)).toContain('Your application goes only to Alpha Finance.');
  await press(tree, 'I agree to share my application.');
  // Another choice needs a new consent.
  await back(); await card(tree, 'Beta Capital'); await press(tree, 'Continue'); await press(tree, 'Submit application');
  expect(textOf(tree)).toContain('Please give consent');
  await back(); await card(tree, 'Alpha special'); await press(tree, 'Apply');
  await press(tree, 'I agree to share my application.'); await press(tree, 'Submit application');
  expect(posts()).toHaveLength(1);
  expect(posts()[0]).toMatchObject({offer_id: 'OF1', amount: 300000, tenure: 60});
  expect(posts()[0]).not.toHaveProperty('lender_id');
  act(() => {tree.unmount();});
});

it('asks for another amount when the offer does not cover it', async () => {
  offersReply = [200, [offer]];
  const tree = await toLenders(200000);
  await pick(tree, 'Change amount or tenure');
  await pick(tree, 'Use these');
  expect(textOf(tree)).not.toContain('Change amount or tenure');
  await card(tree, 'Alpha special'); await press(tree, 'Apply');
  await press(tree, 'I agree to share my application.'); await press(tree, 'Submit application');
  expect(posts()[0]).toMatchObject({offer_id: 'OF1', amount: 250000});
  act(() => {tree.unmount();});
});

it.each([
  ['the state', async (tree: Tree) => {await type(tree, 'State', 'Ke'); await press(tree, 'Kerala');}, {state: 'Kerala'}],
  ['the loan type', async (tree: Tree) => {await pick(tree, 'Personal loan'); await pick(tree, '6 months');}, {loan_type: 'Personal loan', amount: 10000}],
])('forgets the lender when %s changes', async (_, change, sent) => {
  const tree = await toLenders();
  await card(tree, 'Alpha Finance');
  await back(); await change(tree); await press(tree, 'View lenders');
  expect(asked(LENDERS)).toHaveLength(2);
  expect(asked(OFFERS)).toHaveLength(2);
  await submit(tree);
  expect(posts()[0]).toMatchObject(sent);
  expect(posts()[0]).not.toHaveProperty('lender_id');
  act(() => {tree.unmount();});
});

it('still lets the user apply when the lists are empty or cannot be read', async () => {
  lendersReply = [500, {}, 'Down'];
  const tree = await toLenders();
  expect(textOf(tree)).toContain('Could not load all lenders and offers.');
  lendersReply = [200, []];
  await press(tree, 'Retry');
  expect(textOf(tree)).not.toContain('Could not load');
  await submit(tree);
  expect(posts()).toHaveLength(1);
  expect(posts()[0]).not.toHaveProperty('lender_id');
  act(() => {tree.unmount();});
});

it('tells a lender that left from an open application', async () => {
  submitReply = [409, {}, 'Conflict'];
  let tree = await toLenders();
  await card(tree, 'Alpha Finance');
  await press(tree, 'Continue'); await press(tree, 'I agree to share my application.');
  lendersReply = [200, [both[1]]];
  await press(tree, 'Submit application');
  // Back at the list, without the lender.
  expect(textOf(tree)).toContain('Conflict');
  expect(textOf(tree)).toContain('Beta Capital');
  expect(textOf(tree)).not.toContain('Alpha Finance');
  submitReply = [201, made];
  await press(tree, 'Continue'); await press(tree, 'Submit application');
  // The user agreed to that lender only.
  expect(textOf(tree)).toContain('Please give consent');
  expect(posts()).toHaveLength(1);
  act(() => {tree.unmount();});

  submitReply = [409, {}, 'Conflict']; lendersReply = [200, both];
  tree = await toLenders();
  await card(tree, 'Alpha Finance');
  await press(tree, 'Continue'); await press(tree, 'I agree to share my application.');
  lendersReply = [500, {}, 'Down'];
  await press(tree, 'Submit application');
  // The server cannot say which of the two it is, so the form and its message stay.
  expect(route()).toBe('Loan');
  expect(textOf(tree)).toContain('Conflict');
  lendersReply = [200, both];
  await press(tree, 'Submit application');
  expect(route()).toBe('MyLoans');
  act(() => {tree.unmount();});
});

it('goes back to the lenders when the chosen offer has ended', async () => {
  offersReply = [200, [offer]]; submitReply = [409, {}, 'This offer is no longer available'];
  const tree = await toLenders();
  await card(tree, 'Alpha special'); await press(tree, 'Apply'); await press(tree, 'I agree to share my application.');
  offerReply = submitReply; offersReply = [200, []];
  await press(tree, 'Submit application');
  const text = textOf(tree);
  expect(text).toContain('This offer is no longer available');
  expect(text).toContain('Any partner lender');
  expect(text).not.toContain('Alpha special');
  act(() => {tree.unmount();});
});
