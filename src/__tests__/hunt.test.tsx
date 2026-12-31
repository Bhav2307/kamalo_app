/** The treasure hunt, from the practice spin to the scratched card, against the shapes of the server's guide. */
import React from 'react';
import {Animated, Share} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {toHunt} from '../features/hunt/api';
import {reuse} from '../features/hunt/slice';
import {clueLink} from '../features/hunt/links';
import {spinState} from '../features/hunt/selectors';
import {loadHunt, openCard, refreshHuntOnNewDay, spin} from '../features/hunt/thunks';
import {loadHome} from '../features/home/thunks';
import {pay} from '../features/orders/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {angleFor, inkOn} from '../screens/Hunt/SpinWheel';
import {HuntScreen} from '../screens/Hunt/HuntScreen';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {balance} from '../utils/rules';
import {indiaDay} from '../utils/format';
import {referralCode} from '../utils/validators';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

let server: ReturnType<typeof createBackend>;
let store: ReturnType<typeof makeStore>;
let tree: TestRenderer.ReactTestRenderer | null = null;
const calls = (path: string) => server.seen.filter(c => c.path === path).length;
const flush = async (ms = 50) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
const text = () => tree!.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const button = (label: string) => tree!.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function').pop();
const press = async (label: string) => {
  const hit = button(label);
  if (!hit) {throw new Error(`Nothing to press: ${label} in ${text()}`);}
  await act(async () => {hit.props.onPress({});});
  await flush();
};
const type = async (label: string, value: string) => {
  await act(async () => {tree!.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onChangeText === 'function').pop()!.props.onChangeText(value);});
  await flush();
};
const go = async (name: string, params?: object) => {await act(async () => {(navigationRef.navigate as (n: string, p?: object) => void)(name, params);}); await flush();};
const mount = async (initial: 'Login' | 'Tabs' = 'Tabs') => {
  await act(async () => {
    tree = TestRenderer.create(<Provider store={store}><SafeAreaProvider><NavigationContainer ref={navigationRef}><RootNavigator initial={initial} /></NavigationContainer></SafeAreaProvider></Provider>);
  });
  await flush();
};
const request = {kind: 'giftcard' as const, title: 'Amazon', brand: 'amz', amount: 975, coins: 1500, server: {purpose: 'offer', offer: 'amz'}};
const card = {id: 'HRC1', type: 'scratch', status: 'new', expires_at: '2027-01-07T00:00:00Z'};
/** The payment earns a card, as on the server. */
const earnCard = () => {
  const confirm = server.answers['POST /v1/payments/confirm'];
  server.answers['POST /v1/payments/confirm'] = b => {const [code, data] = confirm(b); server.hunt.cards = [card]; return [code, {...(data as object), hunt_card: 'HRC1'}];};
};

beforeEach(async () => {
  jest.useFakeTimers();
  server = createBackend();
  setFetch(server.fetch);
  setTokenProvider(() => 'a');
  store = makeStore();
  store.dispatch({type: 'auth/setTokens', payload: {accessToken: 'a', refreshToken: 'r'}});
  await store.dispatch(loadHome());
  await store.dispatch(syncFromServer());
});
afterEach(() => {if (tree) {act(() => tree!.unmount()); tree = null;} setFetch(null); setTokenProvider(() => null); jest.useRealTimers(); jest.restoreAllMocks();});

describe('data', () => {
  it('still loads Coins, orders and wallet from a server without "drive"', () => {
    expect(balance(store.getState().rewards.ledger)).toBe(24500);
    expect(store.getState().wallet.bal).toBe(1250);
    expect(store.getState().hunt.data!.goal.steps).toHaveLength(5);
    expect(calls('/v1/missions')).toBe(0);
  });
  it('loads the rest when the hunt itself fails', async () => {
    server.answers['GET /v1/hunt'] = () => [404, {}];
    server.answers['GET /v1/wallet'] = () => [200, {active: true, balance: 9}];
    await store.dispatch(syncFromServer());
    expect(store.getState().wallet.bal).toBe(9);
  });
  it('takes an empty answer without crashing, and drops spent cards', () => {
    expect(toHunt({})).toMatchObject({enabled: false, cards: [], clue: null, goal: {steps: []}, week: {days: []}});
    expect(toHunt({enabled: true, cards: [card, {id: 'x', status: 'claimed'}, {id: 'y', status: 'expired'}]}).cards.map(c => c.id)).toEqual(['HRC1']);
  });
  it('knows when the wheel can turn', () => {
    const s = (status: string, paidToday: number, freeLeft = 0) => spinState({status, paidToday, needed: 2, freeLeft, slices: []});
    expect([s('free', 0, 1), s('locked', 1), s('ready', 2), s('used', 4), s('new-word', 2), s('new-word', 1)]).toEqual(['free', 'locked', 'ready', 'used', 'ready', 'locked']);
  });
  it('stops the middle of the picked slice under the pointer, always forward', () => {
    let at = 0;
    for (const slice of [0, 5, 2, 2]) {
      const next = angleFor(slice, 6, at);
      expect(next).toBeGreaterThanOrEqual(at + 1800);
      expect((next + (slice + 0.5) * 60) % 360).toBeCloseTo(0);
      at = next;
    }
  });
  it('reads a code from what was typed or pasted', () => {
    expect([' ab12 ', 'https://kamalo.test/j/ABC', 'https://kamalo.test/j/ABC/?utm=1', 'https://x.test/?ref=q9&b=1', ''].map(referralCode)).toEqual(['AB12', 'ABC', 'ABC', 'Q9', '']);
  });
  it('does not guess for a clue it does not know', () => {
    expect(clueLink('bills')).toEqual({screen: 'Bills'});
    expect(clueLink('constructor')).toBeUndefined();
  });
  it('keeps the old parts when nothing in them changed', () => {
    const old = {a: {x: [1, {y: 2}]}, b: {z: 1}};
    expect(reuse(old, {a: {x: [1, {y: 2}]}, b: {z: 1}})).toBe(old);
    const next = reuse(old, {a: {x: [1, {y: 2}]}, b: {z: 2}});
    expect(next).toEqual({a: {x: [1, {y: 2}]}, b: {z: 2}});
    expect(next.a).toBe(old.a);
    expect(reuse([1, 2], [1])).toEqual([1]);
    expect(reuse({a: 1, c: 1} as object, {a: 1, b: undefined})).toEqual({a: 1, b: undefined});
  });
  it('writes on a slice in a colour that can be read', () => {
    expect(inkOn('#FFFFFF')).not.toBe(inkOn('#000000'));
  });
  it('uses the day in India', () => {
    expect(indiaDay(Date.parse('2026-12-31T18:29:00Z'))).toBe('2026-12-31');
    expect(indiaDay(Date.parse('2026-12-31T18:31:00Z'))).toBe('2027-01-01');
  });
  it('reads the hunt again on a new day only', async () => {
    const before = calls('/v1/hunt');
    store.dispatch(refreshHuntOnNewDay());
    expect(calls('/v1/hunt')).toBe(before);
    jest.setSystemTime(Date.now() + 86400000);
    store.dispatch(refreshHuntOnNewDay());
    expect(calls('/v1/hunt')).toBe(before + 1);
  });
  it('hands over the card of a payment', async () => {
    earnCard();
    const res = await store.dispatch(pay({request, method: 'UPI', useCoins: false}));
    expect(res.payload).toMatchObject({ok: true, huntCard: 'HRC1'});
  });
  it('reads the hunt again before a spin or card can be tried once more', async () => {
    server.answers['POST /v1/hunt/spin'] = () => [409, {}, 'Make 2 more payments today to spin'];
    let before = calls('/v1/hunt');
    expect((await store.dispatch(spin())).payload).toBe('Make 2 more payments today to spin');
    expect(calls('/v1/hunt')).toBe(before + 1);
    server.answers['POST /v1/hunt/rewards/HRC1/open'] = () => [503, {}, 'x'];
    before = calls('/v1/hunt');
    expect((await store.dispatch(openCard('HRC1'))).payload).toMatch(/will not be paid twice/);
    expect(calls('/v1/hunt')).toBe(before + 1);
  });
  it('forgets the hunt on sign-out, also when an answer comes late', async () => {
    const late = store.dispatch(loadHunt());
    store.dispatch({type: 'auth/logout'});
    await late;
    expect(store.getState().hunt.data).toBeNull();
  });
});

describe('screens', () => {
  it('shows the short view on Home, and nothing when the hunt is off', async () => {
    await mount(); await flush(3000);
    expect(text()).toContain('1/5 done · complete all for 3,000 Coins');
    expect(text()).not.toContain("Today's Drive");
    server.hunt.enabled = false;
    await act(async () => {await store.dispatch(loadHunt());});
    expect(button('OPEN TREASURE HUNT')).toBeUndefined();
    await go('Hunt');
    expect(text()).toContain('The treasure hunt is closed right now.');
  });
  it('draws only the section with news, and nothing for the same answer', async () => {
    await mount(); await go('Hunt'); await flush(3000);
    const own = () => tree!.root.findByType(HuntScreen).findAll(n => (n.type as unknown) === 'Text').map(n => n.props as {children?: unknown});
    let before = own();
    await act(async () => {await store.dispatch(loadHunt());});
    expect(own().filter(p => !before.includes(p))).toEqual([]);
    before = own();
    server.hunt.squad = {...server.hunt.squad, paid_friends: 1};
    await act(async () => {await store.dispatch(loadHunt());});
    const drawn = own().filter(p => !before.includes(p)).map(p => [p.children].flat().join(''));
    expect(drawn).toContain('1/3 friends paid this week · 1,000 Coins');
    expect(drawn.length).toBeLessThan(5);
  });
  it('makes the practice spin once, and shows its result only when the wheel stands', async () => {
    // The Jest preset ends every native animation after 16 ms. The turn of the wheel gets its real length here.
    const timing = Animated.timing;
    jest.spyOn(Animated, 'timing').mockImplementation((v, c) => (c.duration === 4200
      ? {start: (cb?: (r: {finished: boolean}) => void) => {setTimeout(() => cb?.({finished: true}), 4200);}, stop: () => {}, reset: () => {}} as never : timing(v, c)));
    await mount(); await go('Hunt');
    expect(text()).toContain('This is a practice spin');
    await press('Practice spin');
    await flush(1000);
    expect(text()).not.toContain('Better luck next time');
    await flush(6000);
    expect(text()).toContain('Better luck next time');
    expect(text()).toContain('Make 2 more payments today to spin');
    expect(button('SPIN')!.props.disabled).toBe(true);
    expect(calls('/v1/hunt/spin')).toBe(1);
  });
  it('goes from a payment to the scratch card and its clue', async () => {
    earnCard();
    await mount();
    await go('Payment', {request});
    await press('PAY ₹975'); await flush(500);
    await press('Scratch your card');
    expect(text()).toContain('Scratch here');
    const cover = tree!.root.findAll(n => n.props.testID === 'scratch-cover' && typeof n.type === 'string')[0];
    expect(typeof cover.props.onResponderGrant).toBe('function');
    expect(text()).not.toContain('You won');
    await press('Show without scratching'); await flush(1500);
    expect(text()).toContain('You won 30 Coins');
    expect(calls('/v1/hunt/rewards/HRC1/open')).toBe(1);
    await press('Pay a bill or do a recharge');
    expect(navigationRef.getCurrentRoute()!.name).toBe('Bills');
  });
  it('says why a card is gone, without offering to try again', async () => {
    server.hunt.cards = [card];
    server.answers['POST /v1/hunt/rewards/HRC1/open'] = () => [410, {}, 'This card has expired'];
    await mount(); await go('HuntCard', {id: 'HRC1'});
    await press('Show without scratching');
    expect(text()).toContain('This card has expired');
    expect(button('Try again')).toBeUndefined();
  });
  it('claims a weekly reward with a button', async () => {
    server.hunt.cards = [{id: 'HRC1', type: 'weekly', coins: 500}];
    await store.dispatch(loadHunt());
    await mount(); await go('HuntCard', {id: 'HRC1'});
    expect(text()).toContain('Weekly reward');
    await press('CLAIM 500 COINS');
    expect(calls('/v1/hunt/rewards/HRC1/open')).toBe(1);
  });
  it('lists past rewards and the leaderboard', async () => {
    await mount(); await go('HuntRewards');
    expect(text()).toContain('+40');
    await go('HuntLeaders');
    expect(text()).toContain('2. Test User');
  });
  it('sends the referral code with the one-time code', async () => {
    await mount('Login');
    await type('+91 · Mobile number', '9876543210');
    await press('Have a referral code?');
    await type('Referral code (optional)', 'https://kamalo.test/j/abc');
    await press('Get OTP');
    await type('One-time code', '123456');
    expect(server.seen.find(c => c.path === '/v1/auth/otp/verify')!.body).toEqual({phone: '9876543210', otp: '123456', request_id: 'RQ1', referral_code: 'ABC'});
  });
  it('shares the text of the server together with the link', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({action: 'sharedAction'} as never);
    server.answers['GET /v1/profile/referral'] = () => [200, {code: 'ABC', joined: 2, url: 'https://kamalo.test/j/ABC', share_text: 'Join me'}];
    await mount(); await go('ReferSheet'); await press('Share');
    expect(share).toHaveBeenCalledWith({message: 'Join me https://kamalo.test/j/ABC'});
  });
});
