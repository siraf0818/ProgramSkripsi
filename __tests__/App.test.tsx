/**
 * @format
 */

import 'react-native';
import React from 'react';
import App from '../App';

// Note: import explicitly to use the types shipped with jest.
import {it} from '@jest/globals';

// Note: test renderer must be required after react-native.
import {act, create} from 'react-test-renderer';

it('renders the benchmark lab and toggles cart state', () => {
  const renderer = create(<App />);

  expect(renderer.root.findByProps({testID: 'memoization-lab'})).toBeTruthy();

  act(() => {
    renderer.root.findByProps({testID: 'item-1-toggle'}).props.onPress();
  });

  expect(renderer.root.findByProps({testID: 'item-1-status'}).props.children).toBe(
    'Di keranjang',
  );
});
