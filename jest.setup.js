/* eslint-env jest */
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-razorpay', () => ({__esModule: true, default: {open: jest.fn(async () => ({razorpay_payment_id: 'pay_test', razorpay_signature: 'sig_test'}))}}));
jest.mock('react-native-config', () => ({__esModule: true, default: {API_BASE_URL: 'https://api.test.invalid'}}));
jest.mock('@react-native-clipboard/clipboard', () => ({__esModule: true, default: {setString: jest.fn(), getString: jest.fn()}}));
