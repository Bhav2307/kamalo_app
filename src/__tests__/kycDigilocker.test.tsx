import React from 'react';
import {AppState, Image, Linking, PermissionsAndroid, Platform} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createBackend} from '../../jest/backend';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {store} from '../app/store';
import {authActions} from '../features/auth/slice';
import {digilockerTxn} from '../features/auth/digilockerTxn';
import {confirmOtp, requestOtp, submitPan} from '../features/auth/thunks';
import {Button, Toggle} from '../components/atoms';
import {FormField, OtpBoxes} from '../components/molecules';
import {KycScreen} from '../screens/Kyc/KycScreen';
import {Provider} from 'react-redux';
import {SafeAreaProvider} from 'react-native-safe-area-context';

const mockCapture = jest.fn();
const mockStatus = jest.fn();
jest.mock('react-native-camera-kit', () => {
  const R = require('react');
  return {
    CameraType: {Front: 'front', Back: 'back'},
    Camera: R.forwardRef((props: any, ref: any) => {
      R.useImperativeHandle(ref, () => ({capture: mockCapture, checkDeviceCameraAuthorizationStatus: mockStatus}));
      return R.createElement('Camera', props);
    }),
  };
});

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
const takeSelfie = async (tree: ReactTestRenderer.ReactTestRenderer) => {for (const label of ['Start selfie check', 'Take photo', 'Use this photo']) {await press(tree, label);}};
const calls = (path: string) => backend.seen.filter(c => c.path === path);

beforeEach(async () => {
  mockCapture.mockReset().mockResolvedValue({uri: 'file:///selfie1.jpg', name: 'selfie1.jpg'});
  mockStatus.mockReset().mockResolvedValue(true);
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

it('sends the date of birth picked in the calendar', async () => {
  // A new server, because the user of beforeEach has already done the PAN step.
  backend = createBackend({onboarded: false});
  setFetch(backend.fetch);
  store.dispatch(authActions.logout());
  await store.dispatch(requestOtp('9876543210'));
  await store.dispatch(confirmOtp({phone: '9876543210', code: '123456'}));
  const tree = await mount();
  const tap = (label: string) => act(async () => {tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0].props.onPress();});
  await press(tree, 'Start with PAN');
  await act(async () => {tree.root.findByType(FormField).props.onChangeText('abcde1234f');});
  await act(async () => {tree.root.findByType(Toggle).props.onPress();});
  await press(tree, 'Verify PAN');
  expect(JSON.stringify(tree.toJSON())).toContain('Choose your date of birth');
  expect(calls('/v1/kyc/pan/verify')).toHaveLength(0);
  for (const label of ['Date of birth', '1990', 'Jan 1990', '15 Jan 1990', 'Done']) {await tap(label);}
  await press(tree, 'Verify PAN');
  expect(calls('/v1/kyc/pan/verify')[0].body).toEqual({pan: 'ABCDE1234F', dob: '1990-01-15', consent: true});
  act(() => tree.unmount());
});

it('opens DigiLocker, verifies with the saved txn_id, then asks for the selfie', async () => {
  const tree = await startVerification();
  expect(open).toHaveBeenCalledWith('https://digilocker.test/start');
  expect(await digilockerTxn.load(store.getState().auth.userId)).toBe('DL1');
  await press(tree, "I've finished");
  expect(calls('/v1/kyc/aadhaar/digilocker/verify')[0].body).toEqual({txn_id: 'DL1'});
  expect(await digilockerTxn.load(store.getState().auth.userId)).toBeNull();
  await takeSelfie(tree);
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

describe('Aadhaar OTP', () => {
  const NUMBER = '234567890123';
  const text = (tree: ReactTestRenderer.ReactTestRenderer) => JSON.stringify(tree.toJSON());
  const toNumber = async () => {
    const tree = await mount();
    await press(tree, 'Upgrade to full KYC');
    await press(tree, 'Use Aadhaar OTP');
    expect(text(tree)).toContain('Please give consent');
    await act(async () => {tree.root.findByType(Toggle).props.onPress();});
    await press(tree, 'Use Aadhaar OTP');
    return tree;
  };
  const enter = async (tree: ReactTestRenderer.ReactTestRenderer, v: string) => {await act(async () => {tree.root.findByType(FormField).props.onChangeText(v);});};
  const code = async (tree: ReactTestRenderer.ReactTestRenderer, v: string) => {await act(async () => {tree.root.findByType(OtpBoxes).props.onChange(v);}); await press(tree, 'Verify code');};

  it('checks the number and the code, then asks for the selfie', async () => {
    const tree = await toNumber();
    await enter(tree, '1234');
    await press(tree, 'Send code');
    expect(calls('/v1/kyc/aadhaar/otp')).toHaveLength(0);
    await enter(tree, NUMBER);
    await press(tree, 'Send code');
    expect(calls('/v1/kyc/aadhaar/otp')[0].body).toEqual({aadhaar: NUMBER, consent: true});
    await code(tree, '000000');
    expect(text(tree)).toContain('The code is incorrect');
    await code(tree, '123456');
    expect(calls('/v1/kyc/aadhaar/verify')[1].body).toEqual({txn_id: 'AT1', otp: '123456'});
    await takeSelfie(tree);
    expect(calls('/v1/kyc/liveness')[0].body).toMatchObject({liveness_token: 'LT2'});
    expect(JSON.stringify(store.getState())).not.toContain(NUMBER);
    act(() => tree.unmount());
  });

  it('lets the user switch when the server wants DigiLocker', async () => {
    backend.answers['POST /v1/kyc/aadhaar/otp'] = () => [422, {}, 'Verify your Aadhaar with DigiLocker'];
    const tree = await toNumber();
    await enter(tree, NUMBER);
    await press(tree, 'Send code');
    expect(text(tree)).toContain('Verify your Aadhaar with DigiLocker');
    await press(tree, 'Use DigiLocker instead');
    await press(tree, 'Verify with DigiLocker');
    expect(open).toHaveBeenCalled();
    act(() => tree.unmount());
  });
});

describe('selfie', () => {
  const text = (tree: ReactTestRenderer.ReactTestRenderer) => JSON.stringify(tree.toJSON());
  const cameras = (tree: ReactTestRenderer.ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Camera');
  const toSelfie = async () => {const tree = await startVerification(); await press(tree, "I've finished"); return tree;};

  it('opens the front camera, shows the photo, and lets the user take another', async () => {
    const tree = await toSelfie();
    expect(cameras(tree)).toHaveLength(0);
    await press(tree, 'Start selfie check');
    expect(cameras(tree)[0].props.cameraType).toBe('front');
    await press(tree, 'Take photo');
    expect(tree.root.findByType(Image).props.source).toEqual({uri: 'file:///selfie1.jpg'});
    expect(cameras(tree)).toHaveLength(0);
    mockCapture.mockResolvedValue({uri: '/data/selfie2.jpg', name: 'selfie2.jpg'});
    await press(tree, 'Retake');
    expect(cameras(tree)).toHaveLength(1);
    await press(tree, 'Take photo');
    expect(tree.root.findByType(Image).props.source).toEqual({uri: 'file:///data/selfie2.jpg'});
    expect(calls('/v1/kyc/liveness')).toHaveLength(0);
    expect(store.getState().auth.kyc).toBe('min');
    act(() => tree.unmount());
  });

  it('stays on the camera when the photo fails', async () => {
    mockCapture.mockRejectedValue(new Error('no'));
    const tree = await toSelfie();
    await press(tree, 'Start selfie check');
    await press(tree, 'Take photo');
    expect(text(tree)).toContain('Could not take the photo');
    expect(button(tree, 'Take photo')!.props.loading).toBe(false);
    act(() => tree.unmount());
  });

  it('keeps the photo when the server refuses, and does not finish KYC', async () => {
    backend.answers['POST /v1/kyc/liveness'] = () => [422, {}, 'Face not clear'];
    const tree = await toSelfie();
    await takeSelfie(tree);
    expect(text(tree)).toContain('Face not clear');
    expect(store.getState().auth.kyc).toBe('min');
    await press(tree, 'Retake');
    expect(text(tree)).not.toContain('Face not clear');
    act(() => tree.unmount());
  });

  it('explains a refused camera on iOS, but not while iOS is still asking', async () => {
    mockStatus.mockResolvedValue(-1);
    const tree = await toSelfie();
    await press(tree, 'Start selfie check');
    expect(button(tree, 'Take photo')).toBeDefined();
    mockStatus.mockResolvedValue(false);
    await act(async () => {onAppState('active');});
    await flush();
    expect(button(tree, 'Open settings')).toBeDefined();
    act(() => tree.unmount());
  });

  it('explains a refused camera on Android, and goes on once it is allowed in settings', async () => {
    const os = Platform.OS;
    Platform.OS = 'android';
    try {
      jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('never_ask_again');
      const check = jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
      const tree = await toSelfie();
      await press(tree, 'Start selfie check');
      expect(button(tree, 'Open settings')).toBeDefined();
      check.mockResolvedValue(true);
      await act(async () => {onAppState('active');});
      await flush();
      expect(cameras(tree)).toHaveLength(1);
      act(() => tree.unmount());
    } finally {Platform.OS = os;}
  });
});
