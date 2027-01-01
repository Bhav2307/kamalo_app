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
import {Linking} from 'react-native';
import {LanguageContext} from '../hooks/language';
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

const server = createBackend();
const PATH = '/v1/lending/loan-applications';
const base = {id: 'LN-1', loan_type: 'Home loan', occupation: 'Service', amount: 300000, tenure: 60, emi: 6227, rate: 9, approved_amount: null as number | null, status: 'Applied', verification: 'unpaid', applied_at: '2026-12-29T09:15:22.010Z', note: 'n'};
let mine: object[] = [];
let submitReply: [number, unknown, string?] = [201, {}];
server.answers[`POST ${PATH}`] = () => {if (submitReply[0] < 300) {mine = [submitReply[1] as object];} return submitReply;};
server.answers[`GET ${PATH}`] = () => [200, mine];
server.answers[`GET ${PATH}/LN-1`] = () => [200, mine[0]];

const mount = async (lang: 'en' | 'hi' = 'en'): Promise<Tree> => {
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await act(async () => {await store.dispatch(loadHome()); await store.dispatch(syncFromServer());});
  let tree!: Tree;
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><LanguageContext.Provider value={lang}><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></LanguageContext.Provider></SafeAreaProvider></Provider>);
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
const posts = () => server.seen.filter(c => c.method === 'POST' && c.path === PATH);
const route = () => navigationRef.getCurrentRoute()?.name;

const OFFERS = '/v1/lending/loan-offers';
const offer = {
  id: 'OF1', title: 'Salaried personal loan', tag: 'New', loan_type: 'Personal loan', lender: {name: 'Portal Finance', rbi_registration: 'N-14.0001'},
  interest_type: 'Fixed', benchmark: '', method: 'Reducing balance', rate_min: 11.5, rate_max: 18, apr_from: 12.4, apr_to: 24.1,
  example: {amount: 100000, tenure: 12, rate: 11.5, emi: 8862, fee: 1500, apr: 15.2}, amount_min: 25000, amount_max: 400000, tenures: [12, 24],
  fee_type: 'percent', fee_value: 1.5, fee_min: 999, fee_max: 10000, doc_charge: null, prepay_after: 6, prepay_charge: 2, penal_type: 'percent', penal_value: 2, bounce_charge: null,
  age_min: 21, age_max: 58, min_income: 25000, min_cibil: 700, occupations: ['Service'], states: ['Maharashtra', 'Goa'], collateral: '', documents: [],
  features: ['f1', 'f2', 'f3', 'f4', 'f5'], cooling_days: 3, kfs_url: 'https://example.com/kfs.pdf',
};
let offers: object[] = [];
let offerReply: [number, unknown, string?] = [200, offer];
server.answers[`GET ${OFFERS}`] = () => [200, offers];
server.answers[`GET ${OFFERS}/OF1`] = () => offerReply;
const ENDED: [number, unknown, string] = [409, {}, 'This offer is no longer available'];
const tapCard = async (tree: Tree, times = 1) => {
  const texts = tree.root.findAll(n => (n.type as unknown) === 'Text' && [n.props.children].flat().join('') === offer.title);
  let node = texts[0];
  while (typeof node.props.onPress !== 'function') {node = node.parent!;}
  await act(async () => {for (let i = 0; i < times; i++) {node.props.onPress();}});
  await flush();
};
const toForm = async (tree: Tree) => {await open('Money'); await tapCard(tree); await press(tree, 'Apply');};
const fillOffer = async (tree: Tree) => {
  await type(tree, 'Monthly income', '45000'); await press(tree, 'Goa'); await slide(tree, 200000); await pick(tree, '12 months'); await press(tree, 'Continue');
  await press(tree, 'I agree to share my application.');
};

beforeAll(() => {jest.useFakeTimers(); setTokenProvider(() => store.getState().auth.token); setFetch(server.fetch);});
beforeEach(() => {server.seen.length = 0; mine = []; offers = [offer]; offerReply = [200, offer]; submitReply = [201, {...base, fee: {amount: 10, coins_back: 1000}}];});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

it('has no offers section when there are none, or when they cannot be read', async () => {
  offers = [];
  const tree = await mount();
  await open('Money');
  expect(textOf(tree)).not.toContain('Offers for you');
  expect(textOf(tree)).toContain('Apply for a loan');
  // A live offer always names its occupations and states. Without them it is a mistake in the data.
  offers = [{...offer, states: []}, {...offer, id: 'OF2', occupations: []}];
  await open('MyLoans'); await act(async () => {navigationRef.goBack();}); await flush();
  expect(textOf(tree)).not.toContain('Offers for you');
  const answer = server.answers[`GET ${OFFERS}`];
  server.answers[`GET ${OFFERS}`] = () => [500, {}, 'Down'];
  await open('MyLoans'); await act(async () => {navigationRef.goBack();}); await flush();
  server.answers[`GET ${OFFERS}`] = answer;
  expect(textOf(tree)).not.toContain('Offers for you');
  act(() => {tree.unmount();});
});

it('shows the offer with its disclosures and counts one tap', async () => {
  const link = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const tree = await mount();
  await open('Money');
  const card = textOf(tree);
  ['Offers for you', 'New', 'Portal Finance', 'from 11.5% a year', '12.4% to 24.1%', '₹25,000 to ₹4,00,000', '• f4'].forEach(x => expect(card).toContain(x));
  expect(card).not.toContain('• f5');
  await tapCard(tree, 2);
  expect(route()).toBe('LoanOffer');
  // The tap answers 404 here, and that is ignored.
  expect(server.seen.filter(c => c.path === `${OFFERS}/OF1/tap`)).toHaveLength(1);
  const text = textOf(tree);
  ['N-14.0001', 'Fixed', 'Reducing balance', '11.5% to 18% a year', '₹8,862', '15.2%', '1.5% · ₹999 to ₹10,000', 'After 6 EMIs', '2% of the amount prepaid', '2% of the overdue EMI', '21 to 58 years', '700 or more', 'Maharashtra · Goa', '3 days'].forEach(x => expect(text).toContain(x));
  ['Bounce charge', 'Document charge', 'Benchmark', 'Collateral', 'Documents'].forEach(x => expect(text).not.toContain(x));
  await press(tree, 'Key Fact Statement');
  expect(link).toHaveBeenCalledWith(offer.kfs_url);
  act(() => {tree.unmount();});
});

it('does not let the user apply without a Key Fact Statement', async () => {
  offerReply = [200, {...offer, kfs_url: ''}];
  const tree = await mount();
  await open('LoanOffer', {id: 'OF1'});
  expect(textOf(tree)).toContain('The Key Fact Statement is missing');
  expect(tree.root.findAll(n => n.props.label === 'Apply' && n.props.disabled === true).length).toBeGreaterThan(0);
  act(() => {tree.unmount();});
});

it('goes back and reads the list again when the offer has ended', async () => {
  offerReply = ENDED;
  const tree = await mount();
  await open('Money');
  offers = [];
  await tapCard(tree);
  expect(route()).toBe('Money');
  expect(store.getState().notifications.toast).toContain('no longer available');
  expect(textOf(tree)).not.toContain('Offers for you');
  act(() => {tree.unmount();});
});

it('applies with the limits of the offer and needs a state', async () => {
  submitReply = [201, {...base, loan_type: 'Personal loan', lender: 'Portal Finance', offer_id: 'OF1', terms: null}];
  const tree = await mount();
  await toForm(tree);
  expect(tree.root.findAll(n => ['Home loan', 'Self-employed'].includes(n.props.label))).toHaveLength(0);
  // The form itself allows ₹5,00,000 for this loan type.
  expect(textOf(tree)).toContain('From ₹25,000 to ₹4,00,000');
  await slide(tree, 200000); await press(tree, 'Continue');
  expect(textOf(tree)).toContain('Enter your monthly income');
  await type(tree, 'Monthly income', '45000'); await press(tree, 'Continue');
  expect(textOf(tree)).toContain('Choose a state from the list');
  // The form offers Kerala, this lender does not.
  await type(tree, 'State', 'Kerala'); await press(tree, 'Continue');
  expect(textOf(tree)).toContain('Choose a state from the list');
  await type(tree, 'State', ''); await press(tree, 'Goa'); await press(tree, 'Continue');
  expect(textOf(tree)).toContain('Choose a tenure');
  // The lender is known already, so there is no step to choose one.
  await pick(tree, '12 months'); await press(tree, 'Continue');
  expect(textOf(tree)).toContain('Your application goes only to Portal Finance.');
  await press(tree, 'I agree to share my application.');
  await press(tree, 'Submit application');
  expect(posts().map(c => c.body)).toEqual([{
    offer_id: 'OF1', loan_type: 'Personal loan', occupation: 'Service', amount: 200000, tenure: 12, monthly_income: 45000, consent: true, state: 'Goa',
  }]);
  expect(route()).toBe('LoanDetails');
  ['Sent to Portal Finance', 'EMI (indicative)', 'Interest rate (indicative)'].forEach(x => expect(textOf(tree)).toContain(x));
  act(() => {tree.unmount();});
});

it('tells an ended offer from an open application', async () => {
  submitReply = [409, {}, 'You already have an open application'];
  let tree = await mount();
  await toForm(tree); await fillOffer(tree); await press(tree, 'Submit application');
  expect(route()).toBe('MyLoans');
  act(() => {tree.unmount();});

  submitReply = ENDED;
  tree = await mount();
  await toForm(tree); await fillOffer(tree);
  offerReply = ENDED; offers = [];
  await press(tree, 'Submit application');
  expect(route()).toBe('Money');
  expect(textOf(tree)).not.toContain('Offers for you');
  act(() => {tree.unmount();});

  offers = [offer]; offerReply = [200, offer];
  tree = await mount();
  await toForm(tree); await fillOffer(tree);
  // The server cannot say which of the two it is, so the form and its message stay.
  offerReply = [500, {}, 'Down'];
  await press(tree, 'Submit application');
  expect(route()).toBe('Loan');
  expect(textOf(tree)).toContain('This offer is no longer available');
  act(() => {tree.unmount();});
});

it('keeps the form when the user does not match the offer', async () => {
  submitReply = [422, {}, 'Your income is below the minimum of this offer'];
  const tree = await mount();
  await toForm(tree); await fillOffer(tree); await press(tree, 'Submit application');
  expect(route()).toBe('Loan');
  expect(textOf(tree)).toContain('Your income is below the minimum of this offer');
  act(() => {tree.unmount();});
});

it('shows the approved terms in place of what was applied for, and never says Defaulted', async () => {
  const terms = {amount: 180000, rate: 14, tenure: 24, emi: 16162, apr: 16.9, fee: 3000, lender: 'Portal Finance'};
  mine = [{...base, status: 'Defaulted', lender: 'Portal Finance', terms}];
  const tree = await mount();
  await open('MyLoans');
  const text = textOf(tree);
  ['₹1,80,000', '14% a year', '24 months', '₹16,162', '16.9%', '₹3,000', 'Portal Finance', 'Disbursed'].forEach(x => expect(text).toContain(x));
  ['₹3,00,000', '₹6,227', 'indicative', 'Defaulted', 'overdue', 'Your loan has been paid out.'].forEach(x => expect(text).not.toContain(x));
  act(() => {tree.unmount();});
});

it('shows offers in Hindi', async () => {
  const tree = await mount('hi');
  await open('Money');
  expect(textOf(tree)).toContain('11.5% सालाना से शुरू');
  await tapCard(tree);
  const text = textOf(tree);
  ['11.5% से 18% सालाना', '21 से 58 साल', '12 महीने · 24 महीने', '₹999 से ₹10,000', 'बकाया EMI का 2%', '6 EMI के बाद', 'समय से पहले चुकाई गई राशि का 2%', 'मुख्य तथ्य विवरण'].forEach(x => expect(text).toContain(x));
  await press(tree, 'आवेदन करें');
  act(() => {tree.unmount();});
});

it.each([[null, null], [0, null], [1, 'After 1 EMI']])('shows when prepayment is allowed: %p', async (prepay_after, line) => {
  offerReply = [200, {...offer, prepay_after}];
  const tree = await mount();
  await open('LoanOffer', {id: 'OF1'});
  const parts = textOf(tree).split(' | ');
  expect(parts).toContain('2% of the amount prepaid');
  expect(parts.includes('Prepayment allowed')).toBe(!!line);
  if (line) {expect(parts).toContain(line);}
  act(() => {tree.unmount();});
});
