/** The footer of a page stays above the phone's system buttons and above the keyboard. */
import React from 'react';
import {KeyboardAvoidingView, Platform, StyleSheet, Text, View} from 'react-native';
import TestRenderer, {act} from 'react-test-renderer';
import {ScreenLayout} from '../components/templates/ScreenLayout';

const BOTTOM = 48;
jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0, left: 0, right: 0, bottom: 48})}));

const draw = (footer?: React.ReactNode, header?: React.ReactNode) => {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {tree = TestRenderer.create(<ScreenLayout title="Page" footer={footer} header={header}><Text>Body</Text></ScreenLayout>);});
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

describe('content behind the system buttons', () => {
  const fades = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAll(n => n.type === View && n.props.testID === 'system-bar-fade');
  afterEach(() => {jest.restoreAllMocks();});

  test('fades out on Android, takes no touches and stays below the last item', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const tree = draw();
    const [fade] = fades(tree);
    expect(fade.props.pointerEvents).toBe('none');
    const room = tree.root.findAll(n => n.props.contentContainerStyle)[0].props.contentContainerStyle;
    expect(StyleSheet.flatten(fade.props.style).height).toBeGreaterThan(BOTTOM);
    expect(StyleSheet.flatten(fade.props.style).height).toBeLessThanOrEqual(Number(StyleSheet.flatten(room).paddingBottom));
    act(() => tree.unmount());
  });

  test('has no fade with a footer, on a tab, or on iOS', () => {
    const ios = draw();
    expect(fades(ios)).toHaveLength(0);
    act(() => ios.unmount());
    jest.replaceProperty(Platform, 'OS', 'android');
    for (const tree of [draw(<Text>Send</Text>), draw(undefined, <Text>Header</Text>)]) {
      expect(fades(tree)).toHaveLength(0);
      act(() => tree.unmount());
    }
  });
});
