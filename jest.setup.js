/* eslint-env jest */
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-config', () => ({__esModule: true, default: {API_BASE_URL: 'https://api.test.invalid', USE_MOCK: 'false'}}));
jest.mock('@react-native-clipboard/clipboard', () => ({__esModule: true, default: {setString: jest.fn(), getString: jest.fn()}}));
