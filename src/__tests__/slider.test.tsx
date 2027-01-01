import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {Slider, sliderStep} from '../components/atoms';

const touch = (x: number, t: number) => ({nativeEvent: {locationX: x, pageX: x, pageY: 0}, touchHistory: {numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: t,
  touchBank: [{touchActive: true, startPageX: 10, startPageY: 0, startTimeStamp: 1, currentPageX: x, currentPageY: 0, currentTimeStamp: t, previousPageX: 10, previousPageY: 0, previousTimeStamp: 1}]}});

it('moves in round steps and reaches both ends', () => {
  expect([sliderStep(10000, 500000), sliderStep(0, 50), sliderStep(200000, 900000)]).toEqual([2000, 1, 5000]);
  const onChange = jest.fn();
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {tree = TestRenderer.create(<Slider label="Loan amount" value={10000} min={10000} max={499999} onChange={onChange} />);});
  const box = () => tree.root.findAll(n => n.props.accessibilityRole === 'adjustable' && n.props.onLayout)[0].props;
  act(() => {box().onLayout({nativeEvent: {layout: {width: 320}}});});
  // Each event needs a later time than the one before, or it is ignored.
  let time = 1;
  const drag = (x: number) => act(() => {box().onResponderGrant(touch(10, ++time)); box().onResponderMove(touch(x, ++time));});
  drag(160);
  expect(onChange.mock.calls.pop()![0] % 2000).toBe(0);
  drag(900);
  expect(onChange).toHaveBeenLastCalledWith(499999);
  act(() => {box().onAccessibilityAction({nativeEvent: {actionName: 'increment'}});});
  expect(onChange).toHaveBeenLastCalledWith(12000);
  act(() => {box().onAccessibilityAction({nativeEvent: {actionName: 'decrement'}});});
  expect(onChange).toHaveBeenLastCalledWith(10000);
  act(() => {tree.unmount();});
});
