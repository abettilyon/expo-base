import React from 'react';
import { render } from '@testing-library/react-native';

import HomeScreen from '../(tabs)/index';

describe('HomeScreen', () => {
  it('shows the hello there message', () => {
    const { getByText } = render(<HomeScreen />);
    expect(getByText('hello there')).toBeTruthy();
  });
});
