/* eslint-env jest */
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-razorpay', () => ({__esModule: true, default: {open: jest.fn(async () => ({razorpay_payment_id: 'pay_test', razorpay_signature: 'sig_test'}))}}));
jest.mock('react-native-hyperkyc-sdk', () => ({__esModule: true, default: {launch: jest.fn((_, done) => done({status: ''}))}}));
jest.mock('react-native-config', () => ({__esModule: true, default: {API_BASE_URL: 'https://api.test.invalid'}}));
jest.mock('@react-native-clipboard/clipboard', () => ({__esModule: true, default: {setString: jest.fn(), getString: jest.fn()}}));
jest.mock('@react-native-firebase/messaging', () => ({
  AuthorizationStatus: {AUTHORIZED: 1, PROVISIONAL: 2},
  getMessaging: jest.fn(() => ({})),
  getToken: jest.fn(async () => 'test-token'),
  deleteToken: jest.fn(async () => {}),
  requestPermission: jest.fn(async () => 1),
  onMessage: jest.fn(() => () => {}),
  onTokenRefresh: jest.fn(() => () => {}),
  onNotificationOpenedApp: jest.fn(() => () => {}),
  getInitialNotification: jest.fn(async () => null),
  setBackgroundMessageHandler: jest.fn(),
}));
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn(async () => 'kamalo_default'), displayNotification: jest.fn(async () => ''),
    onForegroundEvent: jest.fn(() => () => {}), onBackgroundEvent: jest.fn(), getInitialNotification: jest.fn(async () => null),
  },
  AndroidImportance: {HIGH: 4},
  EventType: {PRESS: 1},
}));
jest.mock('@bam.tech/react-native-image-resizer', () => ({__esModule: true, default: {createResizedImage: jest.fn(async () => ({uri: 'file:///small.jpg'}))}}));
jest.mock('@dr.pogodin/react-native-fs', () => ({unlink: jest.fn(async () => {}), readDir: jest.fn(async () => []), CachesDirectoryPath: '/cache'}));
jest.mock('react-native-image-picker', () => ({launchImageLibrary: jest.fn(async () => ({didCancel: true}))}));
jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(async () => {throw Object.assign(new Error('canceled'), {code: 'OPERATION_CANCELED'});}),
  types: {pdf: 'application/pdf'}, errorCodes: {OPERATION_CANCELED: 'OPERATION_CANCELED'}, isErrorWithCode: e => !!e && 'code' in e,
}));
