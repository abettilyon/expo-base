/* eslint-disable import/first */
import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('expo-auth-session/providers/google', () => ({
  useAuthRequest: () => [null, null, jest.fn()],
  discovery: {},
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

import { AuthProvider } from '@/hooks/use-auth';
import HomeScreen from '../(tabs)/index';

describe('HomeScreen', () => {
  it('renders the Google sign-in call-to-action', async () => {
    const { findByText } = render(
      <AuthProvider>
        <HomeScreen />
      </AuthProvider>
    );
    expect(await findByText('Sign in with your Google account to continue.')).toBeTruthy();
    expect(await findByText('Continue with Google')).toBeTruthy();
  });
});
