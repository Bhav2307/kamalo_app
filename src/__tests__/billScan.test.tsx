/** Scanning a bill: what is sent, what the answer fills in, and what each refusal says. */
import React from 'react';
import {BackHandler, PermissionsAndroid, Platform} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import {readDir, unlink} from '@dr.pogodin/react-native-fs';
import {pick} from '@react-native-documents/picker';
import {launchImageLibrary} from 'react-native-image-picker';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {createBackend} from '../../jest/backend';
import {makeStore} from '../app/store';
import {BILLERS} from '../data/catalog';
import {BillPayScreen} from '../screens/Bills/BillScreens';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {messages} from '../utils/validators';

const mockCapture = jest.fn();
jest.mock('react-native-camera-kit', () => {
  const R = require('react');
  return {
    CameraType: {Front: 'front', Back: 'back'},
    Camera: R.forwardRef((props: any, ref: any) => {
      R.useImperativeHandle(ref, () => ({capture: mockCapture, checkDeviceCameraAuthorizationStatus: async () => true}));
      return R.createElement('Camera', props);
    }),
  };
});

type Tree = TestRenderer.ReactTestRenderer;
const SCAN = 'POST /v1/bbps/bills/scan';
const bill = {bill_id: 'BL1', biller: 'uppcl', ref: '004215336812', customer: 'T••• U•••', amount: 1770, due_in_days: 5, coins: 20};
const metrics = {frame: {x: 0, y: 0, width: 390, height: 844}, insets: {top: 0, left: 0, right: 0, bottom: 0}};
const navigate = jest.fn();
const goBack = jest.fn();
let server: ReturnType<typeof createBackend>;
let append: jest.SpyInstance;

const flush = async () => {for (let i = 0; i < 20; i++) {await act(async () => {await new Promise<void>(r => setImmediate(() => r()));});}};
const textOf = (tree: Tree) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => [n.props.children].flat().join('')).join(' | ');
const can = (tree: Tree, label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
const press = async (tree: Tree, label: string) => {
  const hits = can(tree, label);
  if (!hits.length) {throw new Error(`Nothing to press: ${label}`);}
  await act(async () => {hits[hits.length - 1].props.onPress({});});
  await flush();
};
const number = (tree: Tree) => tree.root.findAll(n => n.props.accessibilityLabel === 'Consumer number' && typeof n.props.onChangeText === 'function')[0].props.value;
const scans = () => server.seen.filter(c => c.path === '/v1/bbps/bills/scan');
const deleted = () => (unlink as jest.Mock).mock.calls.map(c => c[0]);
const mount = async (category = 'Electricity', biller = 'UPPCL') => {
  let tree!: Tree;
  const props: any = {navigation: {navigate, goBack}, route: {params: {category}}};
  await act(async () => {tree = TestRenderer.create(<SafeAreaProvider initialMetrics={metrics}><Provider store={makeStore()}><BillPayScreen {...props} /></Provider></SafeAreaProvider>);});
  await press(tree, biller);
  return tree;
};
const openScan = async () => {const tree = await mount(); await press(tree, 'Scan bill'); return tree;};
const photograph = async (tree: Tree) => {await press(tree, 'Open camera'); await press(tree, 'Take photo'); await press(tree, 'Use this photo');};
const choosePdf = (size: number | null = 1000) => (pick as jest.Mock).mockResolvedValueOnce([{uri: 'file:///tmp/my%20bill.pdf', name: 'my bill.pdf', size}]);

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = 'android';
  jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
  append = jest.spyOn(FormData.prototype, 'append');
  mockCapture.mockResolvedValue({uri: 'file:///bill1.jpg', name: 'bill1.jpg'});
  BILLERS.Electricity = [{code: 'uppcl', name: 'UPPCL', payBy: 'bill'}, {code: 'other', name: 'Other Power', payBy: 'bill'}];
  BILLERS.Mobile = [{code: 'air', name: 'Airtel', payBy: 'recharge'}];
  server = createBackend();
  server.answers[SCAN] = () => [200, bill, 'Bill fetched'];
  setTokenProvider(() => 'a');
  setFetch(server.fetch);
});
afterEach(() => {setFetch(null); setTokenProvider(() => null); jest.restoreAllMocks();});

it('photographs a bill, fills in the number and pays the scanned bill', async () => {
  const tree = await openScan();
  expect(textOf(tree)).toContain('Google Gemini');
  await press(tree, 'Open camera');
  expect(tree.root.findByType('Camera' as any).props.cameraType).toBe('back');
  await press(tree, 'Take photo');
  expect(scans()).toHaveLength(0); // nothing leaves the phone before the user confirms
  await press(tree, 'Use this photo');
  expect((ImageResizer.createResizedImage as jest.Mock).mock.lastCall.slice(0, 5)).toEqual(['file:///bill1.jpg', 2400, 2400, 'JPEG', 85]);
  expect(append.mock.calls).toEqual([['biller', 'uppcl'], ['bill', {uri: 'file:///small.jpg', name: 'bill.jpg', type: 'image/jpeg'}]]);
  expect(number(tree)).toBe('004215336812');
  expect(textOf(tree)).toContain('T••• U•••');
  await press(tree, 'PAY ₹1,770');
  expect(navigate).toHaveBeenCalledWith('Payment', {request: expect.objectContaining({amount: 1770, server: {purpose: 'bill', bill_id: 'BL1'}})});
  expect(deleted().sort()).toEqual(['file:///bill1.jpg', 'file:///small.jpg']);
  act(() => tree.unmount());
});

it('drops the scanned bill when the user corrects the number', async () => {
  const tree = await openScan();
  await photograph(tree);
  await act(async () => {tree.root.findAll(n => n.props.accessibilityLabel === 'Consumer number' && typeof n.props.onChangeText === 'function')[0].props.onChangeText('004215336813');});
  expect(can(tree, 'PAY ₹1,770')).toHaveLength(0);
  expect(can(tree, 'Fetch bill').length).toBeGreaterThan(0);
  act(() => tree.unmount());
});

it('sends a photo from the gallery as a JPEG', async () => {
  (launchImageLibrary as jest.Mock).mockResolvedValueOnce({assets: [{uri: 'file:///tmp/pick.heic', fileName: 'pick.heic'}]});
  const tree = await openScan();
  await press(tree, 'Choose from gallery');
  expect(scans()).toHaveLength(0);
  await press(tree, 'Read this bill');
  expect(append.mock.calls[1]).toEqual(['bill', {uri: 'file:///small.jpg', name: 'bill.jpg', type: 'image/jpeg'}]);
  expect(number(tree)).toBe('004215336812');
  expect(deleted()).toContain('file:///tmp/pick.heic');
  act(() => tree.unmount());
});

it('deletes the second copy that the Android picker leaves, and nothing else', async () => {
  (launchImageLibrary as jest.Mock).mockResolvedValueOnce({assets: [{uri: 'file:///cache/rn_image_picker_lib_temp_a.jpg'}]});
  (readDir as jest.Mock).mockResolvedValueOnce(['rn_image_picker_lib_temp_a.jpg', 'rn_image_picker_lib_temp_b.jpg', 'other.jpg'].map(name => ({name, path: `/cache/${name}`})));
  const tree = await openScan();
  await press(tree, 'Choose from gallery');
  expect(deleted()).toEqual(['file:///cache/rn_image_picker_lib_temp_b.jpg']);
  act(() => tree.unmount());
});

it.each([[3, true], [0, false]])('sends a scan again after an ordinary request has cleared the closed connections (%i closed)', async (closed, works) => {
  // As on Android: an upload fails on each closed connection, and an ordinary request gets past all of them. 0 stands for no network at all.
  let left = closed;
  let uploads = 0;
  setFetch(async (u, i) => {
    const upload = i?.method === 'POST';
    if (upload) {uploads++;}
    if (!works || (upload && left-- > 0)) {throw new TypeError('Network request failed');}
    left = 0;
    return server.fetch(u, i);
  });
  const tree = await openScan();
  await photograph(tree);
  expect(uploads).toBe(works ? 2 : 1);
  expect(can(tree, 'PAY ₹1,770').length > 0).toBe(works);
  expect(textOf(tree).includes('No connection to the server')).toBe(!works);
  act(() => tree.unmount());
});

it('sends a PDF as it is, and deletes only the copy of the app', async () => {
  choosePdf();
  const tree = await openScan();
  await press(tree, 'Choose a PDF');
  expect(textOf(tree)).toContain('my bill.pdf');
  await press(tree, 'Read this bill');
  expect(ImageResizer.createResizedImage).not.toHaveBeenCalled();
  expect(append.mock.calls[1]).toEqual(['bill', {uri: 'file:///tmp/my%20bill.pdf', name: 'bill.pdf', type: 'application/pdf'}]);
  expect(deleted()).toEqual(['file:///tmp/my bill.pdf']);
  act(() => tree.unmount());
});

it('refuses a PDF over 5 MB without sending it', async () => {
  choosePdf(5 * 1024 * 1024 + 1);
  const tree = await openScan();
  await press(tree, 'Choose a PDF');
  await press(tree, 'Read this bill');
  expect(textOf(tree)).toContain(messages.scanTooLarge);
  expect(scans()).toHaveLength(0);
  act(() => tree.unmount());
});

it('says nothing when a picker is closed, and says so when it fails', async () => {
  const tree = await openScan();
  await press(tree, 'Choose from gallery');
  await press(tree, 'Choose a PDF');
  expect(textOf(tree)).not.toContain('Could not open');
  (pick as jest.Mock).mockRejectedValueOnce(new Error('x'));
  await press(tree, 'Choose a PDF');
  expect(textOf(tree)).toContain('Could not open your files');
  act(() => tree.unmount());
});

it.each([
  [404, messages.scanBiller], [413, messages.scanTooLarge], [422, messages.scanPhoto], [429, messages.scanLimit], [503, messages.scanDown],
])('explains a %i and still lets the user type the number', async (status, message) => {
  server.answers[SCAN] = () => [status, {}, 'Server text'];
  const tree = await openScan();
  await photograph(tree);
  expect(textOf(tree)).toContain(message);
  expect(can(tree, 'Retake').length).toBeGreaterThan(0);
  await press(tree, 'Type the number instead');
  expect(number(tree)).toBe('');
  act(() => tree.unmount());
});

it('mentions a password when a PDF cannot be read', async () => {
  server.answers[SCAN] = () => [422, {}, 'Server text'];
  choosePdf(null);
  const tree = await openScan();
  await press(tree, 'Choose a PDF');
  await press(tree, 'Read this bill');
  expect(textOf(tree)).toContain(messages.scanPdf);
  act(() => tree.unmount());
});

it('fills in the number but offers no payment when the bill has no id', async () => {
  server.answers[SCAN] = () => [200, {...bill, bill_id: undefined}];
  const tree = await openScan();
  await photograph(tree);
  expect(number(tree)).toBe('004215336812');
  expect(textOf(tree)).toContain(messages.billUnpayable);
  expect(can(tree, 'PAY ₹1,770')).toHaveLength(0);
  act(() => tree.unmount());
});

it("ignores a late answer after the user moved to another biller", async () => {
  let answer: () => void = () => {};
  const wait = new Promise<void>(r => {answer = r;});
  setFetch(async (u, i) => {await wait; return server.fetch(u, i);});
  const tree = await openScan();
  await photograph(tree);
  await press(tree, 'Change biller');
  await press(tree, 'Other Power');
  answer();
  await flush();
  expect(number(tree)).toBe('');
  expect(can(tree, 'PAY ₹1,770')).toHaveLength(0);
  act(() => tree.unmount());
});

it("closes only the scan with the phone's back button", async () => {
  const add = jest.spyOn(BackHandler, 'addEventListener');
  const tree = await openScan();
  const back = add.mock.calls.filter(c => c[0] === 'hardwareBackPress').pop()![1];
  await act(async () => {expect((back as () => boolean)()).toBe(true);});
  expect(number(tree)).toBe('');
  expect(goBack).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

it('offers no scan for a recharge', async () => {
  const tree = await mount('Mobile', 'Airtel');
  expect(can(tree, 'Scan bill')).toHaveLength(0);
  act(() => tree.unmount());
});
