import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {DateTimeField, DateTimeFieldProps} from '../components/organisms/DateTimePicker';
import {isoDate} from '../utils/format';

type Tree = TestRenderer.ReactTestRenderer;
const mount = (props: Partial<DateTimeFieldProps>) => {
  const onChange = jest.fn();
  let tree!: Tree;
  act(() => {tree = TestRenderer.create(<DateTimeField label="When" value={null} onChange={onChange} {...props} />);});
  press(tree, 'When');
  return {tree, onChange};
};
const find = (tree: Tree, label: string) => tree.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0];
const press = (tree: Tree, label: string) => act(() => {find(tree, label).props.onPress();});
const text = (tree: Tree) => JSON.stringify(tree.toJSON());

beforeEach(() => {jest.useFakeTimers();});
afterEach(() => {jest.useRealTimers();});

it('picks year, month and day, and returns the local day', () => {
  const {tree, onChange} = mount({startView: 'year', initialDate: new Date(2000, 0, 1), maximumDate: new Date(2026, 5, 10)});
  expect(find(tree, 'Done').props.disabled).toBe(true);
  press(tree, '1996');
  press(tree, 'Feb 1996');
  expect(find(tree, '30 Feb 1996')).toBeUndefined();
  press(tree, '29 Feb 1996');
  press(tree, 'Done');
  expect(isoDate(onChange.mock.calls[0][0])).toBe('1996-02-29');
  expect(onChange.mock.calls[0][0].getHours()).toBe(0);
  expect(find(tree, 'Done')).toBeUndefined();
  act(() => tree.unmount());
});

it('does not go past the last date', () => {
  const {tree} = mount({value: new Date(2026, 5, 10), maximumDate: new Date(2026, 5, 10, 9, 0)});
  expect(find(tree, '10 Jun 2026').props.disabled).toBe(false);
  expect(find(tree, '11 Jun 2026').props.disabled).toBe(true);
  expect(find(tree, 'Next month').props.disabled).toBe(true);
  press(tree, 'Choose year');
  expect(find(tree, '2027')).toBeUndefined();
  press(tree, '2026');
  expect(find(tree, 'Jul 2026').props.disabled).toBe(true);
  act(() => tree.unmount());
});

it('asks for the time with the flag, and checks it against the limit', () => {
  const {tree, onChange} = mount({withTime: true, value: new Date(2026, 5, 9, 8, 45), maximumDate: new Date(2026, 5, 10, 9, 30)});
  press(tree, '10 Jun 2026');
  press(tree, 'Set time');
  expect(onChange).not.toHaveBeenCalled();
  const tab = (label: string) => act(() => {tree.root.findAll(n => n.props.accessibilityRole === 'tab' && n.props.onPress && n.findAll(c => c.props.children === label).length > 0)[0].props.onPress();});
  tab('PM');
  expect(text(tree)).toContain('Choose 9:30 am or earlier');
  expect(find(tree, 'Done').props.disabled).toBe(true);
  tab('AM');
  const minute = tree.root.findAll(n => n.props.accessibilityLabel === 'Minute' && n.props.onAccessibilityAction)[0];
  act(() => {minute.props.onAccessibilityAction({nativeEvent: {actionName: 'increment'}});});
  press(tree, 'Done');
  expect(onChange).toHaveBeenCalledWith(new Date(2026, 5, 10, 8, 46));
  act(() => tree.unmount());
});

it('keeps the old value on cancel', () => {
  const {tree, onChange} = mount({value: new Date(2026, 5, 9)});
  press(tree, '12 Jun 2026');
  press(tree, 'Cancel');
  expect(onChange).not.toHaveBeenCalled();
  press(tree, 'When');
  expect(find(tree, '9 Jun 2026').props.accessibilityState.selected).toBe(true);
  act(() => tree.unmount());
});
