/** The Zokudo card: which part is shown, registering, and loads that must never happen twice. */
import React from 'react';
import {AppState} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {hydrate, makeStore, persisted} from '../app/store';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {messages} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

type Tree = TestRenderer.ReactTestRenderer;
const HOME = 'GET /v1/wallet/prepaid';
const LOAD = 'POST /v1/wallet/prepaid/load';
const REGISTER = 'POST /v1/wallet/prepaid/register';
const flush = async (ms = 100) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const textOf = (tree: Tree) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const find = (tree: Tree, label: string, prop: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props[prop] === 'function').pop();
const press = async (tree: Tree, label: string) => {await act(async () => {find(tree, label, 'onPress')!.props.onPress({});}); await flush();};
/** Chips are found by their text. */
const pick = async (tree: Tree, label: string) => {await act(async () => {tree.root.findAll(n => n.props.label === label && typeof n.props.onPress === 'function').pop()!.props.onPress();}); await flush();};
const type = async (tree: Tree, label: string, v: string) => {await act(async () => {find(tree, label, 'onChangeText')!.props.onChangeText(v);}); await flush();};

let server: ReturnType<typeof createBackend>;
let tree: Tree;
let store: ReturnType<typeof makeStore>;
const calls = (key: string) => server.seen.filter(c => `${c.method} ${c.path}` === key).map(c => c.body);
const home = (registered: boolean, status?: string) => {server.answers[HOME] = () => [200, {registered, kyc_status: 'MIN_KYC', card: status ? {status, last4: '0001'} : null}];};
const mount = async () => {
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await act(async () => {navigationRef.navigate('Card');});
  await flush();
};
const open = async () => {
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  setTokenProvider(() => 'a');
  await act(async () => {await store.dispatch(syncFromServer());});
  await mount();
};
const startLoad = async (amount = '100') => {
  await press(tree, 'Add money');
  await type(tree, 'Amount', amount);
  await press(tree, 'Add money');
};

beforeAll(() => {jest.useFakeTimers();});
beforeEach(() => {server = createBackend(); setFetch(server.fetch);});
afterEach(() => {act(() => {tree?.unmount();});});
afterAll(() => {setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

describe('card home', () => {
  it('registers, gets the card and shows it', async () => {
    home(false);
    server.answers[REGISTER] = () => {home(true); return [201, {}];};
    await open();
    await press(tree, 'Register');
    await press(tree, 'Register');
    expect(textOf(tree)).toContain(messages.titleGender);
    expect(textOf(tree)).toContain(messages.email);
    expect(calls(REGISTER)).toHaveLength(0);
    await pick(tree, 'Mrs');
    await pick(tree, 'Female');
    for (const [label, v] of [['Email', 'asha@example.com'], ['Address line 1', '12 Park Road'], ['Address line 2', 'Sector 1'], ['City', 'Greater Noida'], ['State', 'Uttar Pradesh'], ['PIN code', '201301']]) {await type(tree, label, v);}
    await press(tree, 'Register');
    expect(textOf(tree)).toContain(messages.consent);
    await press(tree, 'Zokudo consent');
    await press(tree, 'Register');
    expect(calls(REGISTER)).toEqual([{consent: true, title: 'Mrs', gender: 'F', email: 'asha@example.com', address1: '12 Park Road', address2: 'Sector 1', city: 'Greater Noida', state: 'Uttar Pradesh', zip_code: '201301'}]);
    await press(tree, 'Get card');
    expect(textOf(tree)).toContain('•••• •••• •••• 0001');
    expect(find(tree, 'Add money', 'onPress')).toBeDefined();
  });

  it('gives the card with minimum KYC, and offers full KYC afterwards', async () => {
    const profile = server.answers['GET /v1/profile'];
    server.answers['GET /v1/profile'] = b => {const [code, data] = profile(b); return [code, {...(data as any), user: {...(data as any).user, kyc: 'min'}}];};
    home(true);
    await open();
    expect(store.getState().auth.kyc).toBe('min');
    expect(find(tree, 'Complete full KYC', 'onPress')).toBeUndefined();
    await press(tree, 'Get card');
    expect(textOf(tree)).toContain('•••• •••• •••• 0001');
    expect(find(tree, 'Add money', 'onPress')).toBeDefined();
    expect(textOf(tree)).toContain('Removes the monthly limit on card loads');
    expect(find(tree, 'Order a physical card', 'onPress')).toBeUndefined();
  });

  it('puts a server error next to its field', async () => {
    home(false);
    server.answers[REGISTER] = () => [422, {field: 'city'}, 'City is not valid'];
    await open();
    await press(tree, 'Register');
    await pick(tree, 'Mr');
    await pick(tree, 'Male');
    for (const [label, v] of [['Email', 'a@b.co'], ['Address line 1', 'x'], ['Address line 2', 'x'], ['City', '?'], ['State', 'x'], ['PIN code', '201301']]) {await type(tree, label, v);}
    await press(tree, 'Zokudo consent');
    await press(tree, 'Register');
    expect(tree.root.findAll(n => n.props.label === 'City' && n.props.error === 'City is not valid').length).toBeGreaterThan(0);
  });

  it.each([['LOCKED', 'Your card is locked'], ['BLOCKED', 'Card blocked']])('offers no loading on a %s card', async (status, text) => {
    home(true, status);
    await open();
    expect(textOf(tree)).toContain(text);
    expect(find(tree, 'Add money', 'onPress')).toBeUndefined();
  });

  it('offers a retry when the card cannot be loaded', async () => {
    server.answers[HOME] = () => [503, {}, 'Partner unavailable'];
    await open();
    expect(textOf(tree)).toContain('Partner unavailable');
    home(true, 'ACTIVE');
    await press(tree, 'Retry');
    expect(textOf(tree)).toContain('0001');
  });
});

describe('loading the card', () => {
  beforeEach(() => {home(true, 'ACTIVE');});

  it('loads from the wallet', async () => {
    server.answers[LOAD] = b => [200, {load_id: 'CL1', amount: b.amount, status: 'SUCCESS', balance: 1150}];
    await open();
    await startLoad('99999');
    expect(textOf(tree)).toContain(messages.walletBalance);
    await type(tree, 'Amount', '100');
    await press(tree, 'Add money');
    expect(calls(LOAD)).toEqual([{amount: 100, request_id: expect.any(String)}]);
    expect(textOf(tree)).toContain('₹100 added to your card');
    expect(store.getState().card.pendingLoad).toBeUndefined();
  });

  it('keeps a pending load over a restart and only ever asks about that one', async () => {
    server.answers[LOAD] = () => [202, {load_id: 'CL1', amount: 100, status: 'PENDING'}];
    await open();
    await startLoad();
    expect(textOf(tree)).toContain('Confirming ₹100');
    expect(find(tree, 'Amount', 'onChangeText')).toBeUndefined();
    const saved = JSON.parse(JSON.stringify(persisted(store.getState())));
    act(() => {tree.unmount();});
    store = makeStore();
    store.dispatch(hydrate(saved));
    await mount();
    expect(find(tree, 'Add money', 'onPress')).toBeUndefined();
    await press(tree, 'Confirming ₹100');
    server.answers[LOAD] = () => [200, {load_id: 'CL1', amount: 100, status: 'SUCCESS'}];
    await press(tree, 'Check again');
    expect(calls(LOAD)).toHaveLength(2);
    expect(new Set(calls(LOAD).map(b => b.request_id)).size).toBe(1);
    expect(textOf(tree)).toContain('₹100 added to your card');
  });

  it('keeps the id after a lost answer, also when the next one says to wait', async () => {
    server.answers[LOAD] = () => [503, {}, 'Down'];
    await open();
    await startLoad();
    expect(textOf(tree)).toContain(messages.loadUnknown);
    server.answers[LOAD] = () => [429, {}, 'Too many tries'];
    await press(tree, 'Check again');
    expect(textOf(tree)).toContain('Too many tries');
    server.answers[LOAD] = () => [422, {status: 'FAILED'}, 'Not loaded. The money is back in your wallet'];
    await press(tree, 'Check again');
    expect(textOf(tree)).toContain('The money is back in your wallet');
    server.answers[LOAD] = () => [200, {status: 'SUCCESS'}];
    await type(tree, 'Amount', '50');
    await press(tree, 'Add money');
    const ids = calls(LOAD).map(b => b.request_id);
    expect(new Set(ids.slice(0, 3)).size).toBe(1);
    expect(ids[3]).not.toBe(ids[0]);
  });

  it('lists the loads', async () => {
    server.answers['GET /v1/wallet/prepaid/loads'] = () => [200, {items: [{load_id: 'CL1', amount: 100, status: 'PENDING', at: new Date().toISOString()}]}];
    await open();
    await press(tree, 'Load history');
    expect(textOf(tree)).toContain('Confirming');
    expect(textOf(tree)).toContain('₹100');
  });

  it('forgets the card on sign-out, and ignores what an older app version saved', async () => {
    await open();
    act(() => {store.dispatch({type: 'auth/logout'});});
    expect(store.getState().card).toEqual({});
    act(() => {store.dispatch(hydrate({card: {status: 'active', frozen: false} as never}));});
    expect(persisted(store.getState()).card).toEqual({home: undefined, pendingLoad: undefined});
  });
});

describe('managing the card', () => {
  const LOCK = 'POST /v1/wallet/prepaid/card/lock';
  const PIN = 'POST /v1/wallet/prepaid/card/pin';
  const BALANCE = 'POST /v1/wallet/prepaid/balance';
  const digits = async (pin: string) => {for (const k of [...pin, '✓']) {await press(tree, k);}};
  beforeEach(() => {
    home(true, 'ACTIVE');
    server.answers[BALANCE] = () => [200, {total: 250.5, cards: []}];
  });

  it('shows the balance, and lets the user ask again when it fails', async () => {
    server.answers[BALANCE] = () => [503, {}, 'Down'];
    await open();
    expect(textOf(tree)).toContain('Could not load it');
    server.answers[BALANCE] = () => [200, {total: 250.5, cards: []}];
    await press(tree, 'Card balance');
    expect(textOf(tree)).toContain('₹250.50');
  });

  it('locks and unlocks with the same device id every time', async () => {
    server.answers[LOCK] = b => {home(true, b.action === 'lock' ? 'LOCKED' : 'ACTIVE'); return [200, {}];};
    await open();
    await press(tree, 'Lock card');
    expect(textOf(tree)).toContain('Your card is locked');
    expect(find(tree, 'Set card PIN', 'onPress')).toBeUndefined();
    await press(tree, 'Unlock card');
    expect(find(tree, 'Add money', 'onPress')).toBeDefined();
    expect(calls(LOCK).map(b => b.action)).toEqual(['lock', 'unlock']);
    const ids = [...calls(LOCK), ...calls(BALANCE)].map(b => b.device_id);
    expect(ids[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(new Set(ids).size).toBe(1);
  });

  it('believes the server when the answer to a lock is lost', async () => {
    server.answers[LOCK] = () => {home(true, 'LOCKED'); return [503, {}, 'Down'];};
    await open();
    await press(tree, 'Lock card');
    expect(textOf(tree)).toContain('Your card is locked');
    expect(textOf(tree)).not.toContain('Down');
  });

  it('says so when the lock did not work', async () => {
    server.answers[LOCK] = () => [503, {}, 'Partner is down'];
    await open();
    await press(tree, 'Lock card');
    expect(textOf(tree)).toContain('Partner is down');
    expect(find(tree, 'Lock card', 'onPress')).toBeDefined();
  });

  it('blocks only after the user confirms', async () => {
    server.answers[LOCK] = () => {home(true, 'BLOCKED'); return [200, {}];};
    await open();
    await press(tree, 'Block card');
    expect(calls(LOCK)).toHaveLength(0);
    await press(tree, 'Keep my card');
    expect(calls(LOCK)).toHaveLength(0);
    await press(tree, 'Block card');
    await press(tree, 'Yes, block for good');
    expect(calls(LOCK).map(b => b.action)).toEqual(['block']);
    expect(textOf(tree)).toContain('Card blocked');
    expect(find(tree, 'Card transactions', 'onPress')).toBeUndefined();
  });

  it('sets the PIN after it was typed twice, and never keeps it', async () => {
    server.answers[PIN] = () => [200, {}];
    await open();
    await press(tree, 'Set card PIN');
    await digits('4826');
    await digits('4827');
    expect(textOf(tree)).toContain(messages.pinMismatch);
    expect(calls(PIN)).toHaveLength(0);
    await digits('0826');
    await digits('0826');
    expect(calls(PIN)).toEqual([{device_id: expect.any(String), pin: '0826'}]);
    expect(textOf(tree)).toContain('Your card PIN is set');
    expect(JSON.stringify(store.getState())).not.toContain('0826');
  });

  describe('card details', () => {
    const DETAILS = 'POST /v1/wallet/prepaid/card/details';
    const SHOWN = '4111 2222 3333 0001';
    let onAppState: ((s: string) => void)[];
    beforeEach(() => {
      onAppState = [];
      jest.spyOn(AppState, 'addEventListener').mockImplementation((_, cb: any) => {onAppState.push(cb); return {remove: () => {onAppState = onAppState.filter(x => x !== cb);}} as any;});
      server.answers[DETAILS] = () => [200, {number: '4111222233330001', expiry: '09/31', cvv: '739', type: 'VIRTUAL'}];
    });
    afterEach(() => {jest.restoreAllMocks();});
    const leave = async () => {await act(async () => {onAppState.forEach(cb => cb('background'));}); await flush();};

    it('shows them for a short time, asks the server again, and never keeps them', async () => {
      await open();
      await press(tree, 'View card details');
      expect(calls(DETAILS)).toEqual([{device_id: expect.any(String)}]);
      for (const part of [SHOWN, '09/31', '739']) {expect(textOf(tree)).toContain(part);}
      for (const kept of [store.getState(), persisted(store.getState()), navigationRef.getRootState()]) {expect(JSON.stringify(kept)).not.toMatch(/411122223333|"739"/);}
      for (let i = 0; i < 28; i++) {await flush(1000);}
      expect(textOf(tree)).toContain(SHOWN);
      for (let i = 0; i < 3; i++) {await flush(1000);}
      expect(textOf(tree)).not.toContain(SHOWN);
      expect(textOf(tree)).not.toContain('739');
      await press(tree, 'Show again');
      expect(textOf(tree)).toContain(SHOWN);
      expect(calls(DETAILS)).toHaveLength(2);
    });

    it('hides them when the user leaves the app, also when the answer comes later', async () => {
      await open();
      await press(tree, 'View card details');
      await leave();
      expect(textOf(tree)).not.toContain(SHOWN);
      const answer = server.fetch;
      setFetch(async (url, init) => {if (url.includes('card/details')) {await new Promise<void>(r => setTimeout(() => r(), 5000));} return answer(url, init);});
      await press(tree, 'Show again');
      await leave();
      await flush(6000);
      expect(calls(DETAILS)).toHaveLength(2);
      expect(textOf(tree)).not.toContain(SHOWN);
      expect(find(tree, 'Show again', 'onPress')).toBeDefined();
    });

    it('says so when they are not available', async () => {
      server.answers[DETAILS] = () => [503, {}, 'Partner is down'];
      await open();
      await press(tree, 'View card details');
      expect(textOf(tree)).toContain('Partner is down');
      server.answers[DETAILS] = () => [200, {number: '4111222233330001'}];
      await press(tree, 'Try again');
      expect(textOf(tree)).toContain('The card details are not available right now');
    });

    it('is not offered for a blocked card', async () => {
      home(true, 'BLOCKED');
      await open();
      expect(find(tree, 'View card details', 'onPress')).toBeUndefined();
    });
  });

  describe('physical card', () => {
    const ORDER = 'POST /v1/wallet/prepaid/card/physical';
    const withPhysical = (physical: object | null) => {server.answers[HOME] = () => [200, {registered: true, card: {status: 'ACTIVE', last4: '0001'}, physical_card: physical}];};
    const fill = async () => {
      await press(tree, 'Order a physical card');
      for (const [label, v] of [['Address', ' 12 Park Road '], ['City', 'Greater Noida'], ['State', 'Uttar Pradesh'], ['PIN code', '201301']]) {await type(tree, label, v);}
      await press(tree, 'Order card');
    };

    it('orders one with a full address, and shows the tracking number and fee', async () => {
      server.answers[ORDER] = () => [201, {card_fee: 199, physical_card: {status: 'REQUESTED', order_no: 'PC1', tracking_number: 'TRK77'}}];
      await open();
      await press(tree, 'Order a physical card');
      await type(tree, 'PIN code', '012');
      await press(tree, 'Order card');
      expect(calls(ORDER)).toHaveLength(0);
      expect(tree.root.findAll(n => n.props.label === 'PIN code' && n.props.error === messages.pinCode).length).toBeGreaterThan(0);
      await act(async () => {navigationRef.goBack();});
      await flush(1000);
      await fill();
      expect(calls(ORDER)).toEqual([{address1: '12 Park Road', city: 'Greater Noida', state: 'Uttar Pradesh', zip_code: '201301'}]);
      for (const part of ['Your physical card is ordered', 'PC1', 'TRK77', '₹199']) {expect(textOf(tree)).toContain(part);}
      expect(find(tree, 'Check again', 'onPress')).toBeUndefined();
      // Reading the card again must not lose the fee, which only the order's answer has.
      withPhysical({status: 'REQUESTED', order_no: 'PC1', tracking_number: ''});
      await act(async () => {navigationRef.goBack();});
      await flush(1000);
      await press(tree, 'Physical card');
      expect(textOf(tree)).toContain('₹199');
      expect(textOf(tree)).not.toContain('Tracking number');
      expect(find(tree, 'Order card', 'onPress')).toBeUndefined();
    });

    it('never offers a second order while the first is not confirmed, also after a restart', async () => {
      server.answers[ORDER] = () => [202, {physical_card: {status: 'REQUESTED'}}];
      await open();
      await fill();
      expect(textOf(tree)).toContain('We are confirming your order');
      expect(find(tree, 'Order card', 'onPress')).toBeUndefined();
      const saved = JSON.parse(JSON.stringify(persisted(store.getState())));
      act(() => {tree.unmount();});
      store = makeStore();
      store.dispatch(hydrate(saved));
      await mount();
      expect(find(tree, 'Order a physical card', 'onPress')).toBeUndefined();
      await press(tree, 'Physical card');
      expect(textOf(tree)).toContain('We are confirming your order');
      withPhysical({status: 'REQUESTED', order_no: 'PC2', tracking_number: ''});
      await press(tree, 'Check again');
      expect(textOf(tree)).toContain('Your physical card is ordered');
    });

    it('asks the server when the answer to the order is lost', async () => {
      withPhysical(null);
      server.answers[ORDER] = () => {withPhysical({status: 'PENDING'}); return [503, {}, 'Down'];};
      await open();
      await fill();
      expect(textOf(tree)).toContain('We are confirming your order');
    });

    it('lets the user send it again when the server knows of no order', async () => {
      server.answers[ORDER] = () => [503, {}, 'Down'];
      await open();
      await fill();
      expect(textOf(tree)).toContain(messages.physicalUnknown);
      server.answers[ORDER] = () => [201, {}];
      await press(tree, 'Order card');
      expect(textOf(tree)).toContain('Your physical card is ordered');
    });

    it('offers the order again once it was settled as failed', async () => {
      withPhysical({status: 'PENDING', order_no: 'PC3', tracking_number: ''});
      await open();
      await press(tree, 'Physical card');
      expect(find(tree, 'Order card', 'onPress')).toBeUndefined();
      withPhysical(null);
      await press(tree, 'Check again');
      expect(textOf(tree)).toContain(messages.physicalFailed);
      expect(find(tree, 'Order card', 'onPress')).toBeDefined();
      await act(async () => {navigationRef.goBack();});
      await flush(1000);
      expect(find(tree, 'Order a physical card', 'onPress')).toBeDefined();
    });

    it('puts a refusal next to its field', async () => {
      server.answers[ORDER] = () => [422, {field: 'city'}, 'City is not valid'];
      await open();
      await fill();
      expect(tree.root.findAll(n => n.props.label === 'City' && n.props.error === 'City is not valid').length).toBeGreaterThan(0);
    });
  });

  it('shows the transactions page by page', async () => {
    const row = (i: number) => ({ref: `T${i}`, type: `Shop ${i}`, amount: 10, status: 'SUCCESS', at: new Date().toISOString()});
    const TX = 'GET /v1/wallet/prepaid/transactions';
    server.answers[TX] = () => [200, {items: Array.from({length: 20}, (_, i) => row(i))}];
    await open();
    await press(tree, 'Card transactions');
    expect(textOf(tree)).toContain('Shop 19');
    server.answers[TX] = () => [200, [row(19), row(20)]];
    await press(tree, 'Show more');
    expect(textOf(tree).match(/Shop 19/g)).toHaveLength(1);
    expect(textOf(tree)).toContain('Shop 20');
    expect(find(tree, 'Show more', 'onPress')).toBeUndefined();
  });
});
