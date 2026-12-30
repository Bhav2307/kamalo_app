/** Digital Gold home, opening the account and the live price. */
import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {syncFromServer} from '../features/sync/thunks';
import {AUGMONT_PAGES} from '../data/augmont';
import {loadGoldHome} from '../features/digitalGold/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {toBlocks} from '../screens/DigitalGold/InfoScreen';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const RATES = 'GET /v1/gold/rates';
const REGISTER = 'POST /v1/gold/register';
let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: Tree;
const flush = async (ms = 100) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
/** Moves the clock forward at once, and then lets the countdown tick. Running every frame of minutes would take too long. */
const later = async (ms: number) => {jest.setSystemTime(Date.now() + ms); await flush(2100);};
const text = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const texts = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});
const drawn = () => new Set(texts());
/** The texts that were drawn since then. */
const redrawn = (before: Set<object>) => texts().filter(p => !before.has(p)).map(p => [p.children].flat().join(''));
const find = (label: string, prop: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props[prop] === 'function').pop();
const press = async (label: string) => {await act(async () => {find(label, 'onPress')!.props.onPress({});}); await flush();};
const type = async (label: string, v: string) => {await act(async () => {find(label, 'onChangeText')!.props.onChangeText(v);}); await flush();};
const calls = (key: string) => server.seen.filter(c => `${c.method} ${c.path}` === key).map(c => c.body);
const route = () => navigationRef.getCurrentRoute()?.name;

const rates = (goldBuy = 7210, ms = 270000) => [200, {
  block_id: 'B1', valid_till: new Date(Date.now() + ms).toISOString(),
  gold: {buy: 7000, buy_with_gst: goldBuy, sell: 6800, buy_gst: 210}, silver: {buy: 90, buy_with_gst: 92.7, sell: 86, buy_gst: 2.7},
}] as [number, object];
const account = (o: object = {}) => {server.answers['GET /v1/gold'] = () => [200, {registered: true, kyc_status: 'approved', gold_grams: 0.0493, silver_grams: 2.1574, ...o}];};
const open = async (kyc = 'min') => {
  const profile = server.answers['GET /v1/profile'];
  server.answers['GET /v1/profile'] = b => {const [s, d] = profile(b) as [number, {user: object}]; return [s, {...d, user: {...d.user, kyc}}];};
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  await act(async () => {await store.dispatch(syncFromServer());});
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await flush();
};
const openGold = async (kyc?: string) => {await open(kyc); await act(async () => {navigationRef.navigate('DigitalGold');}); await flush();};

beforeAll(() => {jest.useFakeTimers();});
beforeEach(() => {server = createBackend(); setFetch(server.fetch); server.answers['GET /v1/gold'] = () => [200, {registered: false}]; server.answers[RATES] = () => rates();});
afterEach(() => {act(() => {tree?.unmount();});});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

describe('Digital Gold home', () => {
  it('opens from Home', async () => {
    await open();
    await press('Digital Gold');
    expect(route()).toBe('DigitalGold');
  });
  it('asks for the PAN before an account can be opened', async () => {
    await openGold('none');
    expect(find('Open gold account', 'onPress')).toBeUndefined();
    await press('Verify PAN');
    expect(route()).toBe('Kyc');
  });
  it('shows the grams, their worth, the price and what Augmont requires', async () => {
    account();
    await openGold();
    // 0.0493 × 6800 + 2.1574 × 86 = 335.24 + 185.54
    for (const part of ['0.0493 g', '2.1574 g', '₹7,210 / g', '₹92.70 / g', '₹520.78', '24K 999 Purity', 'Powered by:', 'About Us', 'FAQs', 'Terms & Conditions']) {expect(text()).toContain(part);}
    expect(tree.root.findAll(n => n.props.accessibilityLabel === 'Augmont Gold For All').length).toBeGreaterThan(0);
    expect(text()).not.toContain('KYC is not complete');
  });
  it('opens the texts of Augmont', async () => {
    account();
    await openGold();
    for (const [link, first] of [
      ['About Us', 'Augmont was incorporated in 2013'],
      ['FAQs', 'What is the DigiGold product sold by Augmont?'],
      ['Terms & Conditions', 'By using this facility on the KAMALO Platform'],
    ]) {
      await press(link);
      expect(route()).toBe('GoldInfo');
      expect(text()).toContain(first);
      await act(async () => {navigationRef.goBack();});
      await flush();
    }
  });
  it('keeps every line of the texts, with the partner named and the clauses numbered', () => {
    for (const page of Object.values(AUGMONT_PAGES)) {
      const blocks = toBlocks(page.texts);
      expect(blocks.flatMap(b => [...(b.title ? [b.title] : []), ...b.lines.map(([, words]) => words)])).toEqual(page.texts.map(([, words]) => words));
      expect(JSON.stringify(blocks)).not.toMatch(/__|\{partner\}/);
      expect(new Set(blocks.map(b => b.key)).size).toBe(blocks.length);
    }
    const clauses = toBlocks(AUGMONT_PAGES.terms.texts).filter(b => b.no);
    expect(clauses.map(b => b.no)).toEqual(Array.from({length: 47}, (_, n) => n + 1));
    expect(clauses[46].lines[0][1]).toMatch(/^Except where noted otherwise/);
  });
  it('opens and closes an answer, and draws only that question again', async () => {
    account();
    await openGold();
    await press('FAQs');
    await flush(2000);
    const question = 'What is the DigiGold product sold by Augmont?';
    expect(text()).not.toContain('DigiGold facilitates');
    const before = drawn();
    await press(question);
    expect(text()).toContain('DigiGold facilitates');
    expect(redrawn(before)).toEqual(['FAQs', question, expect.stringMatching(/^DigiGold facilitates/)]);
    await press(question);
    expect(text()).not.toContain('DigiGold facilitates');
  });
  it('starts the long terms with a few clauses only', async () => {
    account();
    await openGold();
    await press('Terms & Conditions');
    expect(text()).toContain('In these Terms, references');
    expect(text()).not.toContain('Except where noted otherwise');
  });
  it.each([['DigitalGold', undefined], ['GoldTrade', {side: 'buy'}]])('draws only the countdown each second on %s', async (name, params) => {
    account();
    await openGold();
    if (params) {await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);});}
    // The dashboard behind it counts its Coins up first.
    await flush(2000);
    const before = drawn();
    await flush(3000);
    const now = redrawn(before);
    expect(now).toHaveLength(1);
    expect(now[0]).toMatch(/^New price in \d:\d\d$/);
  });
  it('draws no card again when a visit finds the same account', async () => {
    account();
    await openGold();
    await flush(2000);
    const before = drawn();
    await act(async () => {await store.dispatch(loadGoldHome());});
    // The title and the line of text at the bottom.
    expect(redrawn(before)).toEqual(['Digital Gold', 'Digital Gold · 24K 999 Purity']);
  });
  it('shows a holding even without a PAN in the app', async () => {
    account({kyc_status: 'pending'});
    await openGold('none');
    expect(text()).toContain('0.0493 g');
    expect(text()).toContain('Verify your PAN to complete it.');
  });
  it('sends the KYC again when the user asks', async () => {
    account({kyc_status: 'pending'});
    server.answers['POST /v1/gold/kyc'] = () => {account(); return [200, {}];};
    await openGold();
    await press('Send details again');
    expect(calls('POST /v1/gold/kyc')).toHaveLength(1);
    expect(text()).not.toContain('KYC is not complete');
  });
  it('can be tried again when the account does not load', async () => {
    server.answers['GET /v1/gold'] = () => [503, {}, 'down'];
    await openGold();
    expect(text()).toContain('Could not load your gold account');
    account();
    await press('Retry');
    expect(text()).toContain('0.0493 g');
  });
});

describe('opening the account', () => {
  it('checks the form, sends it and shows the account', async () => {
    server.answers[REGISTER] = () => {account({gold_grams: 0, silver_grams: 0}); return [201, {registered: true, kyc_status: 'pending'}];};
    await openGold();
    await press('Open gold account');
    await type('Email (optional)', 'wrong');
    await press('Open account');
    for (const m of [messages.pinCode, messages.email, messages.consent]) {expect(text()).toContain(m);}
    expect(calls(REGISTER)).toHaveLength(0);
    await type('PIN code', '411038');
    await type('Email (optional)', '');
    await press('Augmont consent');
    await press('Open account');
    expect(calls(REGISTER)).toEqual([{consent: true, pincode: '411038'}]);
    expect(route()).toBe('DigitalGold');
    expect(text()).toContain('0 g');
  });
  it('works for a user without an email', async () => {
    const profile = server.answers['GET /v1/profile'];
    server.answers['GET /v1/profile'] = b => {const [st, d] = profile(b) as [number, {user: object}]; return [st, {...d, user: {...d.user, email: null}}];};
    server.answers[REGISTER] = () => {account(); return [201, {}];};
    await openGold();
    await press('Open gold account');
    await type('PIN code', '411038');
    await press('Augmont consent');
    await press('Open account');
    expect(calls(REGISTER)).toEqual([{consent: true, pincode: '411038'}]);
  });
  it('shows why the server refused', async () => {
    server.answers[REGISTER] = () => [422, {}, 'PIN code is not served'];
    await openGold();
    await press('Open gold account');
    await type('PIN code', '411038');
    await press('Augmont consent');
    await press('Open account');
    expect(route()).toBe('GoldRegister');
    expect(text()).toContain('PIN code is not served');
  });
});

describe('live price', () => {
  it('counts down and gets a new price when it expires', async () => {
    await openGold();
    expect(text()).toMatch(/New price in 4:(30|29)/);
    await later(60000);
    expect(text()).toMatch(/New price in 3:2\d/);
    expect(calls(RATES)).toHaveLength(1);
    server.answers[RATES] = () => rates(7300);
    await later(212000);
    expect(calls(RATES)).toHaveLength(2);
    expect(text()).toContain('₹7,300 / g');
    expect(text()).not.toContain('₹7,210');
  });
  it('hides an expired price and does not keep asking after a failure', async () => {
    await openGold();
    server.answers[RATES] = () => [503, {}, 'The gold partner is not answering'];
    await later(300000);
    expect(text()).toContain('The gold partner is not answering');
    expect(text()).not.toContain('₹7,210');
    expect(calls(RATES)).toHaveLength(2);
    server.answers[RATES] = () => rates(7300);
    await press('Retry');
    expect(text()).toContain('₹7,300 / g');
  });
  it('does not flood the server when the clock of the phone is wrong', async () => {
    server.answers[RATES] = () => rates(7210, -3600000);
    await openGold();
    expect(text()).toContain('₹7,210 / g');
    await later(20000);
    expect(calls(RATES)).toHaveLength(1);
    server.answers[RATES] = () => rates(7210, 3600000);
    await later(15000);
    expect(text()).toMatch(/New price in (5:00|4:5\d)/);
  });
  it('stops while another screen is open', async () => {
    await openGold();
    await press('FAQs');
    await later(600000);
    expect(calls(RATES)).toHaveLength(1);
    await act(async () => {navigationRef.goBack();});
    await flush();
    expect(calls(RATES)).toHaveLength(2);
  });
});
