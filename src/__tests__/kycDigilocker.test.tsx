import React from 'react';
import {AppState, Linking} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createBackend} from '../../jest/backend';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {store} from '../app/store';
import {authActions} from '../features/auth/slice';
import {digilockerTxn} from '../features/auth/digilockerTxn';
import {confirmOtp, requestOtp, submitPan} from '../features/auth/thunks';
import {Button, Toggle} from '../components/atoms';
import {KycScreen} from '../screens/Kyc/KycScreen';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';

let backend: ReturnType<typeof createBackend>;
let onAppState: (s: string) => void = () => {};
let open: jest.SpyInstance;

const flush = async () => {for (let i = 0; i < 20; i++) {await act(async () => {await new Promise<void>(r => setImmediate(() => r()));});}};
const metrics = {frame: {x: 0, y: 0, width: 390, height: 844}, insets: {top: 0, left: 0, right: 0, bottom: 0}};
const mount = async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    const props: any = {navigation: {goBack: jest.fn(), replace: jest.fn()}};
    tree = ReactTestRenderer.create(<SafeAreaProvider initialMetrics={metrics}><Provider store={store}><KycScreen {...props} /></Provider></SafeAreaProvider>);
  });
  await flush();
  return tree;
};
const button = (tree: ReactTestRenderer.ReactTestRenderer, label: string) => tree.root.findAllByType(Button).find(b => b.props.label === label);
const press = async (tree: ReactTestRenderer.ReactTestRenderer, label: string) => {await act(async () => {button(tree, label)!.props.onPress();}); await flush();};
const startVerification = async () => {
  const tree = await mount();
  await press(tree, 'Upgrade to full KYC');
  await act(async () => {tree.root.findByType(Toggle).props.onPress();});
  await press(tree, 'Verify with DigiLocker');
  return tree;
};
const calls = (path: string) => backend.seen.filter(c => c.path === path);

beforeEach(async () => {
  await AsyncStorage.clear();
  backend = createBackend({onboarded: false});
  setFetch(backend.fetch);
  setTokenProvider(() => store.getState().auth.token);
  store.dispatch(authActions.logout());
  await store.dispatch(requestOtp('9876543210'));
  await store.dispatch(confirmOtp({phone: '9876543210', code: '123456'}));
  await store.dispatch(submitPan({pan: 'abcde1234f', dob: '1990-01-15'}));
  open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, cb: any) => {onAppState = cb; return {remove: jest.fn()} as any;});
});
afterEach(() => {jest.restoreAllMocks(); setFetch(null); setTokenProvider(() => null);});

it('sends consent with the PAN', () => {
  expect(calls('/v1/kyc/pan/verify')[0].body).toEqual({pan: 'ABCDE1234F', dob: '1990-01-15', consent: true});
});

it('opens DigiLocker, verifies with the saved txn_id, then asks for the selfie', async () => {
  const tree = await startVerification();
  expect(open).toHaveBeenCalledWith('https://digilocker.test/start');
  expect(await digilockerTxn.load(store.getState().auth.userId)).toBe('DL1');
  await press(tree, "I've finished");
  expect(calls('/v1/kyc/aadhaar/digilocker/verify')[0].body).toEqual({txn_id: 'DL1'});
  expect(await digilockerTxn.load(store.getState().auth.userId)).toBeNull();
  await press(tree, 'Start selfie check');
  expect(calls('/v1/kyc/liveness')[0].body).toMatchObject({liveness_token: 'LT1'});
  expect(store.getState().auth.kyc).toBe('full');
  act(() => tree.unmount());
});

it('checks on coming back, stays quiet until the user has finished', async () => {
  const done = backend.answers['POST /v1/kyc/aadhaar/digilocker/verify'];
  backend.answers['POST /v1/kyc/aadhaar/digilocker/verify'] = () => [400, {}, 'Not finished yet'];
  const tree = await startVerification();
  await act(async () => {onAppState('active');});
  await flush();
  expect(JSON.stringify(tree.toJSON())).not.toContain('Not finished yet');
  await press(tree, "I've finished");
  expect(JSON.stringify(tree.toJSON())).toContain('Not finished yet');
  backend.answers['POST /v1/kyc/aadhaar/digilocker/verify'] = done;
  await act(async () => {onAppState('active');});
  await flush();
  expect(button(tree, 'Start selfie check')).toBeDefined();
  act(() => tree.unmount());
});

it('reopens the waiting step after the screen was closed, for the same user only', async () => {
  await digilockerTxn.save(store.getState().auth.userId, 'DL1');
  let tree = await mount();
  expect(button(tree, "I've finished")).toBeDefined();
  act(() => tree.unmount());
  await digilockerTxn.save('someone-else', 'DL1');
  tree = await mount();
  expect(button(tree, "I've finished")).toBeUndefined();
  act(() => tree.unmount());
});
