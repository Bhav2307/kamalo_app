import React from 'react';
import {AppState, Image, Linking, PermissionsAndroid, Platform} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import {unlink} from '@dr.pogodin/react-native-fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createBackend} from '../../jest/backend';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {deletePhoto} from '../services/image';
import {store} from '../app/store';
import {authActions} from '../features/auth/slice';
import {digilockerTxn} from '../features/auth/kycTxn';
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
  // This server has no HyperVerge check, so the older steps open.
  await press(tree, 'Start verification');
  await press(tree, 'Verify with DigiLocker');
  return tree;
};
const takeSelfie = async (tree: ReactTestRenderer.ReactTestRenderer) => {for (const label of ['Start selfie check', 'Take photo', 'Use this photo']) {await press(tree, label);}};
const calls = (path: string) => backend.seen.filter(c => c.path === path);

beforeEach(async () => {
  (unlink as jest.Mock).mockReset().mockResolvedValue(undefined);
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
  expect(JSON.stringify(tree.toJSON())).toContain('Choose your gender');
  await act(async () => {tree.root.findAll(n => n.props.label === 'Female' && typeof n.props.onPress === 'function')[0].props.onPress();});
  await press(tree, 'Verify PAN');
  expect(calls('/v1/kyc/pan/verify')[0].body).toEqual({pan: 'ABCDE1234F', dob: '1990-01-15', gender: 'Female', consent: true});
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
    await press(tree, 'Start verification');
    expect(text(tree)).toContain('Please give consent');
    await act(async () => {tree.root.findByType(Toggle).props.onPress();});
    await press(tree, 'Start verification');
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

  it('sends a smaller copy of the photo as a form', async () => {
    const append = jest.spyOn(FormData.prototype, 'append');
    const tree = await toSelfie();
    await takeSelfie(tree);
    expect((ImageResizer.createResizedImage as jest.Mock).mock.lastCall[0]).toBe('file:///selfie1.jpg');
    expect(append.mock.calls).toEqual([['liveness_token', 'LT1'], ['selfie', {uri: 'file:///small.jpg', name: 'selfie.jpg', type: 'image/jpeg'}]]);
    expect(text(tree)).toContain('Full KYC complete');
    act(() => tree.unmount());
  });

  const deleted = () => (unlink as jest.Mock).mock.calls.map(c => c[0]);

  it('deletes both photo files after the upload, even when deleting fails', async () => {
    (unlink as jest.Mock).mockRejectedValue(new Error('ENOENT'));
    const tree = await toSelfie();
    await press(tree, 'Start selfie check');
    await press(tree, 'Take photo');
    expect(deleted()).toEqual([]);
    await press(tree, 'Use this photo');
    expect(deleted().sort()).toEqual(['file:///selfie1.jpg', 'file:///small.jpg']);
    expect(text(tree)).toContain('Full KYC complete');
    act(() => tree.unmount());
  });

  it('keeps the photo for another try after a failed upload, and deletes it on a retake or on leaving', async () => {
    backend.answers['POST /v1/kyc/liveness'] = () => [422, {}, 'Face not clear'];
    const tree = await toSelfie();
    await takeSelfie(tree);
    expect(deleted()).toEqual(['file:///small.jpg']);
    await press(tree, 'Retake');
    expect(deleted()).toEqual(['file:///small.jpg', 'file:///selfie1.jpg']);
    mockCapture.mockResolvedValue({uri: '/data/selfie2.jpg', name: 'selfie2.jpg'});
    await press(tree, 'Take photo');
    act(() => tree.unmount());
    expect(deleted()).toContain('file:///data/selfie2.jpg');
  });

  it('deletes a photo that arrives after the user has left', async () => {
    let arrive: (p: object) => void = () => {};
    mockCapture.mockReturnValue(new Promise(r => {arrive = r;}));
    const tree = await toSelfie();
    await press(tree, 'Start selfie check');
    await press(tree, 'Take photo');
    act(() => tree.unmount());
    arrive({uri: 'file:///late.jpg', name: 'late.jpg'});
    await flush();
    expect(deleted()).toEqual(['file:///late.jpg']);
  });

  it('never deletes anything but a photo file', async () => {
    for (const uri of ['file:///data/cache', 'file:///data/cache/', 'content://media/1.jpg', '']) {await deletePhoto(uri);}
    expect(deleted()).toEqual([]);
  });

  it('does not finish KYC on a success answer without the full level', async () => {
    backend.answers['POST /v1/kyc/liveness'] = () => [200, {level: 'min'}];
    const tree = await toSelfie();
    await takeSelfie(tree);
    expect(store.getState().auth.kyc).toBe('min');
    expect(button(tree, 'Verify Aadhaar again')).toBeDefined();
    act(() => tree.unmount());
  });

  it('goes back to the Aadhaar step when the token has expired', async () => {
    backend.answers['POST /v1/kyc/liveness'] = () => [409, {}, 'Token expired'];
    const tree = await toSelfie();
    await takeSelfie(tree);
    expect(text(tree)).toContain('Token expired');
    expect(button(tree, 'Verify with DigiLocker')).toBeDefined();
    act(() => tree.unmount());
  });

  it('shows the message and waits for the user when the face check is not set up', async () => {
    backend.answers['POST /v1/kyc/liveness'] = () => [503, {}, 'Face check is not available'];
    const tree = await toSelfie();
    await takeSelfie(tree);
    expect(text(tree)).toContain('Face check is not available');
    expect(button(tree, 'Use this photo')).toBeUndefined();
    await press(tree, 'Verify Aadhaar again');
    expect(button(tree, 'Verify with DigiLocker')).toBeDefined();
    expect(text(tree)).not.toContain('Face check is not available');
    act(() => tree.unmount());
  });

  it('asks the server after a lost answer: finishes if the upload worked, else lets the user send again', async () => {
    const works = backend.answers['POST /v1/kyc/liveness'];
    const lose = (reach: boolean) => setFetch(async (url, init) => {
      if (!url.endsWith('/v1/kyc/liveness')) {return backend.fetch(url, init);}
      if (reach) {works(undefined);}
      throw new Error('Network request failed');
    });
    const tree = await toSelfie();
    lose(false);
    await takeSelfie(tree);
    expect(text(tree)).toContain('No connection to the server');
    expect(store.getState().auth.kyc).toBe('min');
    lose(true);
    await press(tree, 'Use this photo');
    expect(text(tree)).toContain('Full KYC complete');
    act(() => tree.unmount());
  });

  it('says that the photo is not checked to test users only', async () => {
    const NOTE = 'your photo is not checked';
    const tree = await toSelfie();
    await press(tree, 'Start selfie check');
    await press(tree, 'Take photo');
    expect(text(tree)).not.toContain(NOTE);
    const {auth} = store.getState();
    await act(async () => {store.dispatch(authActions.applyUser({...auth, id: auth.userId!, recentBrands: [], testMode: true}));});
    expect(text(tree)).toContain(NOTE);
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
