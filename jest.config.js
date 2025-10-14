/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['@testing-library/jest-native/extend-expect'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native|@react-native-community|expo(nent)?|@expo|expo-router|expo-modules-core|expo-linking|expo-constants|expo-font|expo-image|expo-splash-screen|expo-status-bar|expo-system-ui|expo-haptics|expo-web-browser|expo-auth-session|expo-crypto|expo-secure-store|expo-asset|expo-application|expo-keep-awake|@expo-google-fonts)/)',
  ],
};
