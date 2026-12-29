/** The footer of a page stays above the phone's system buttons and above the keyboard. */
import React from 'react';
import {KeyboardAvoidingView, StyleSheet, Text} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import {ScreenLayout} from '../components/templates/ScreenLayout';

const BOTTOM = 48;
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0, left: 0, right: 0, bottom: 48})}));

const draw = (footer?: React.ReactNode) => {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {tree = TestRenderer.create(<ScreenLayout title="Page" footer={footer}><Text>Body</Text></ScreenLayout>);});
  return tree;
};

test('a footer moves up with the keyboard and leaves room for the system buttons', () => {
  const tree = draw(<Text testID="footer">Send</Text>);
  const avoiding = tree.root.findByType(KeyboardAvoidingView);
  expect(avoiding.props.keyboardVerticalOffset).toBe(-BOTTOM);
  const paddings: unknown[] = [];
  for (let n = avoiding.findAllByProps({testID: 'footer'})[0].parent; n && n !== avoiding; n = n.parent) {paddings.push(StyleSheet.flatten(n.props.style)?.paddingBottom);}
  expect(paddings).toContain(BOTTOM);
  act(() => tree.unmount());
});

test('a page without a footer is drawn as before', () => {
  const tree = draw();
  expect(tree.root.findAllByType(KeyboardAvoidingView)).toHaveLength(0);
  act(() => tree.unmount());
});
