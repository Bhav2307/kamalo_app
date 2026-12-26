module.exports = {
  preset: '@react-native/jest-preset',
  moduleNameMapper: {'^react-redux$': '<rootDir>/node_modules/react-redux/dist/cjs/index.js'},
  setupFiles: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: ['node_modules/(?!(@react-native|react-native|@react-navigation|@reduxjs|immer|redux|react-redux|reselect|redux-thunk)/)'],
};
