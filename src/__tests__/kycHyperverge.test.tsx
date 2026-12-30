import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {createBackend} from '../../jest/backend';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {store} from '../app/store';
import {authActions} from '../features/auth/slice';
import {hyperkycTxn} from '../features/auth/kycTxn';
import {confirmOtp, requestOtp, submitPan} from '../features/auth/thunks';
import {Button, Toggle} from '../components/atoms';
import {FormField} from '../components/molecules';
import {KycScreen} from '../screens/Kyc/KycScreen';

jest.mock('react-native-camera-kit', () => ({CameraType: {Front: 'front'}, Camera: 'Camera'}));

const START = 'POST /v1/kyc/hyperverge/start';
const VERIFY = 'POST /v1/kyc/hyperverge/verify';
const launch = require('react-native-hyperkyc-sdk').default.launch as jest.Mock;
type Tree = ReactTestRenderer.ReactTestRenderer;
let backend: ReturnType<typeof createBackend>;
let onAppState: (s: string) => void = () => {};
let onFocus: () => void = () => {};
const navigate = jest.fn();

const flush = async () => {for (let i = 0; i < 20; i++) {await act(async () => {await new Promise<void>(r => setImmediate(() => r()));});}};
const metrics = {frame: {x: 0, y: 0, width: 390, height: 844}, insets: {top: 0, left: 0, right: 0, bottom: 0}};
const mount = async () => {
  let tree!: Tree;
  await act(async () => {
    const props: any = {navigation: {goBack: jest.fn(), replace: jest.fn(), navigate, addListener: (_: string, cb: () => void) => {onFocus = cb; return () => {};}}};
    tree = ReactTestRenderer.create(<SafeAreaProvider initialMetrics={metrics}><Provider store={store}><KycScreen {...props} /></Provider></SafeAreaProvider>);
  });
  await flush();
  return tree;
};
const text = (tree: Tree) => JSON.stringify(tree.toJSON());
const button = (tree: Tree, label: string) => tree.root.findAllByType(Button).find(b => b.props.label === label);
const press = async (tree: Tree, label: string) => {await act(async () => {button(tree, label)!.props.onPress();}); await flush();};
const calls = (path: string) => backend.seen.filter(c => c.path === path);
const saved = () => hyperkycTxn.load(store.getState().auth.userId);
/** The server's answer to verify. `approved` also raises the level in the profile, as the real server must. */
const answer = (status: string) => {backend.answers[VERIFY] = () => {if (status === 'approved') {backend.answers['POST /v1/kyc/liveness'](undefined);} return [200, {status}];};};
const verify = async () => {
  const tree = await mount();
  await press(tree, 'Upgrade to full KYC');
  await act(async () => {tree.root.findByType(Toggle).props.onPress();});
  await press(tree, 'Start verification');
  return tree;
};

beforeEach(async () => {
  launch.mockReset().mockImplementation((_, done) => done({status: ''}));
  await AsyncStorage.clear();
  backend = createBackend({onboarded: false});
  backend.answers[START] = () => [200, {access_token: 'HT1', workflow_id: 'WF1', transaction_id: 'HV1'}];
  answer('approved');
  setFetch(backend.fetch);
  setTokenProvider(() => store.getState().auth.token);
  store.dispatch(authActions.logout());
  await store.dispatch(requestOtp('9876543210'));
  await store.dispatch(confirmOtp({phone: '9876543210', code: '123456'}));
  await store.dispatch(submitPan({pan: 'abcde1234f', dob: '1990-01-15'}));
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, cb: any) => {onAppState = cb; return {remove: jest.fn()} as any;});
});
afterEach(() => {jest.restoreAllMocks(); setFetch(null); setTokenProvider(() => null);});

it('needs consent, opens the SDK with the server session, and finishes on the server answer', async () => {
  let tree = await mount();
  await press(tree, 'Upgrade to full KYC');
  await press(tree, 'Start verification');
  expect(text(tree)).toContain('Please give consent');
  expect(calls('/v1/kyc/hyperverge/start')).toHaveLength(0);
  act(() => tree.unmount());
  tree = await verify();
  expect(calls('/v1/kyc/hyperverge/start')[0].body).toEqual({consent: true});
  expect(launch.mock.calls[0][0]).toEqual({accessToken: 'HT1', workflowId: 'WF1', transactionId: 'HV1', defaultLangCode: 'en', themeMode: 'DARK'});
  expect(calls('/v1/kyc/hyperverge/verify')[0].body).toEqual({transaction_id: 'HV1'});
  expect(text(tree)).toContain('Full KYC complete');
  expect(store.getState().auth.kyc).toBe('full');
  expect(await saved()).toBeNull();
  act(() => tree.unmount());
});

it('does not believe the SDK: an approval on the phone unlocks nothing', async () => {
  launch.mockImplementation((_, done) => done({status: 'auto_approved'}));
  answer('rejected');
  const tree = await verify();
  expect(text(tree)).toContain('We could not verify you');
  expect(store.getState().auth.kyc).toBe('min');
  expect(await saved()).toBe('HV1');
  expect(button(tree, 'Start verification')).toBeDefined();
  act(() => tree.unmount());
});

it('does not finish when the server approves but the profile is not full, or sends an unknown status', async () => {
  for (const status of ['approved', 'something_new']) {
    backend.answers[VERIFY] = () => [200, {status}];
    const tree = await verify();
    expect(text(tree)).toContain('We are checking your details');
    expect(store.getState().auth.kyc).toBe('min');
    act(() => tree.unmount());
    await hyperkycTxn.clear();
  }
});

it('lets the user start again after closing the SDK, and still catches a late finish', async () => {
  answer('pending');
  const tree = await verify();
  expect(text(tree)).toContain('Your verification is not finished');
  expect(button(tree, 'Start verification')!.props.loading).toBe(false);
  // Android reported the close too early: the user finishes, then comes back.
  answer('approved');
  await act(async () => {onAppState('active');});
  await flush();
  expect(text(tree)).toContain('Full KYC complete');
  act(() => tree.unmount());
});

it('does not ask a user who finished to start again while the server has no result yet, even after a restart', async () => {
  launch.mockImplementation((_, done) => done({status: 'auto_approved'}));
  answer('pending');
  let tree = await verify();
  const waits = () => {
    expect(text(tree)).toContain('We are checking your details');
    expect(text(tree)).not.toContain('not finished');
    expect(button(tree, 'Start verification')).toBeUndefined();
    expect(store.getState().auth.kyc).toBe('min');
  };
  waits();
  await act(async () => {onAppState('active');});
  await flush();
  waits();
  act(() => tree.unmount());
  tree = await mount();
  waits();
  answer('approved');
  await press(tree, 'Check again');
  expect(text(tree)).toContain('Full KYC complete');
  act(() => tree.unmount());
});

it('says why the check stopped, and lets the user start again', async () => {
  answer('pending');
  for (const [result, message] of [
    [{status: 'error', errorCode: 106}, 'Allow the camera'],
    [{status: 'error', errorCode: 111}, 'The connection was lost'],
    [{status: 'error', errorCode: 140}, 'Something went wrong in the check'],
    [{status: 'error', errorCode: 103}, 'Your verification is not finished'],
    [{status: 'user_cancelled', errorCode: 103}, 'Your verification is not finished'],
    [undefined, 'Your verification is not finished'],
  ] as const) {
    launch.mockImplementation((_, done) => done(result));
    const tree = await verify();
    expect(text(tree)).toContain(message);
    expect(button(tree, 'Start verification')!.props.loading).toBe(false);
    act(() => tree.unmount());
    await hyperkycTxn.clear();
  }
});

it('believes the server when the SDK reports an error but the check passed', async () => {
  launch.mockImplementation((_, done) => done({status: 'error', errorCode: 111}));
  const tree = await verify();
  expect(text(tree)).toContain('Full KYC complete');
  act(() => tree.unmount());
});

it('opens the SDK in Hindi for a Hindi user', async () => {
  store.dispatch(authActions.setLang('hi'));
  const tree = await verify();
  expect(launch.mock.calls[0][0]).toMatchObject({defaultLangCode: 'hi', themeMode: 'DARK'});
  act(() => tree.unmount());
});

it('shows a review, and finishes when the user asks again', async () => {
  answer('review');
  const tree = await verify();
  expect(text(tree)).toContain('We are checking your details');
  answer('approved');
  await press(tree, 'Check again');
  expect(text(tree)).toContain('Full KYC complete');
  act(() => tree.unmount());
});

it('keeps the transaction when the answer is lost', async () => {
  backend.answers[VERIFY] = () => [503, {}, 'Try later'];
  const tree = await verify();
  expect(text(tree)).toContain('Try later');
  expect(await saved()).toBe('HV1');
  answer('approved');
  await press(tree, 'Check again');
  expect(text(tree)).toContain('Full KYC complete');
  act(() => tree.unmount());
});

it('picks up a check after the app was closed, for the same user only', async () => {
  await hyperkycTxn.save('someone-else', 'HV1');
  let tree = await mount();
  expect(calls('/v1/kyc/hyperverge/verify')).toHaveLength(0);
  expect(button(tree, 'Upgrade to full KYC')).toBeDefined();
  act(() => tree.unmount());
  await hyperkycTxn.save(store.getState().auth.userId, 'HV1');
  tree = await mount();
  expect(text(tree)).toContain('Full KYC complete');
  expect(launch).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

it('never opens the SDK with an incomplete session', async () => {
  backend.answers[START] = () => [200, {access_token: 'HT1', transaction_id: 'HV1'}];
  const tree = await verify();
  expect(text(tree)).toContain('Verification is not available right now');
  expect(launch).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

it('says so when the SDK is not in the build', async () => {
  launch.mockImplementation(() => {throw new Error('not linked');});
  const tree = await verify();
  expect(text(tree)).toContain('Verification could not open');
  expect(button(tree, 'Start verification')!.props.loading).toBe(false);
  act(() => tree.unmount());
});

it('uses the older steps only when the server has no HyperVerge check', async () => {
  backend.answers[START] = () => [503, {}, 'Busy'];
  let tree = await verify();
  expect(text(tree)).toContain('Busy');
  expect(button(tree, 'Verify with DigiLocker')).toBeUndefined();
  act(() => tree.unmount());
  delete backend.answers[START];
  tree = await verify();
  expect(button(tree, 'Verify with DigiLocker')).toBeDefined();
  act(() => tree.unmount());
});

it('finds a later approval of a rejected check, and still allows a new one while the server is down', async () => {
  answer('rejected');
  let tree = await verify();
  backend.answers[VERIFY] = () => [503, {}, 'Try later'];
  await act(async () => {onAppState('active');});
  await flush();
  expect(button(tree, 'Start verification')).toBeDefined();
  act(() => tree.unmount());
  answer('approved');
  tree = await mount();
  expect(text(tree)).toContain('Full KYC complete');
  expect(await saved()).toBeNull();
  act(() => tree.unmount());
});

it('sends an unregistered user to the card form, and goes on after it', async () => {
  backend.answers[START] = () => [409, {}, 'Not registered'];
  const tree = await verify();
  expect(text(tree)).toContain('Register for the card first');
  await press(tree, 'Register for the card');
  expect(navigate).toHaveBeenCalledWith('CardRegister');
  await act(async () => {onFocus();});
  await flush();
  expect(text(tree)).toContain('Register for the card first');
  backend.answers['GET /v1/wallet/prepaid'] = () => [200, {registered: true, card: null}];
  backend.answers[START] = () => [200, {access_token: 'HT1', workflow_id: 'WF1', transaction_id: 'HV1'}];
  await act(async () => {onFocus();});
  await flush();
  await press(tree, 'Start verification');
  expect(text(tree)).toContain('Full KYC complete');
  act(() => tree.unmount());
});

it('shows the reason when a registered user is refused', async () => {
  backend.answers['GET /v1/wallet/prepaid'] = () => [200, {registered: true, card: null}];
  backend.answers[START] = () => [409, {}, 'Not now'];
  const tree = await verify();
  expect(text(tree)).toContain('Not now');
  expect(button(tree, 'Start verification')).toBeDefined();
  act(() => tree.unmount());
});

it('asks for the email only when the profile has none', async () => {
  store.dispatch(authActions.applyUser({...store.getState().auth, id: store.getState().auth.userId!, email: ''} as any));
  backend.answers['GET /v1/wallet/prepaid'] = () => [200, {registered: true, card: null}];
  backend.answers[START] = b => (b.email ? [200, {access_token: 'HT1', workflow_id: 'WF1', transaction_id: 'HV1'}] : [422, {field: 'email'}, 'Email needed']);
  let tree = await verify();
  const field = () => tree.root.findByType(FormField);
  expect(field().props.error).toBe('Email needed');
  act(() => field().props.onChangeText('wrong'));
  await press(tree, 'Start verification');
  expect(field().props.error).toBe('Enter a valid email address');
  expect(calls('/v1/kyc/hyperverge/start')).toHaveLength(1);
  act(() => field().props.onChangeText(' a@b.in '));
  await press(tree, 'Start verification');
  expect(calls('/v1/kyc/hyperverge/start')[1].body).toEqual({consent: true, email: 'a@b.in'});
  act(() => tree.unmount());
  store.dispatch(authActions.applyUser({...store.getState().auth, id: store.getState().auth.userId!, email: 'a@b.in', kyc: 'min'} as any));
  tree = await mount();
  await press(tree, 'Upgrade to full KYC');
  expect(tree.root.findAllByType(FormField)).toHaveLength(0);
  act(() => tree.unmount());
});

it('finishes by itself when the profile becomes full while the screen is open', async () => {
  answer('review');
  const tree = await verify();
  expect(text(tree)).toContain('We are checking your details');
  await act(async () => {store.dispatch(authActions.applyUser({...store.getState().auth, id: store.getState().auth.userId!, kyc: 'full'} as any));});
  await flush();
  expect(text(tree)).toContain('Full KYC complete');
  act(() => tree.unmount());
});
