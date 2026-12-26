import React from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {Button, Toggle} from '../components/atoms';
import {ListItem, PinPad} from '../components/molecules';

const render = (el: React.ReactElement) => {
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {r = TestRenderer.create(el);});
  return r;
};
const press = (r: TestRenderer.ReactTestRenderer, label: string) =>
  act(() => {r.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')[0].props.onPress();});

describe('components', () => {
  it('Button calls onPress', () => {
    const fn = jest.fn();
    press(render(<Button label="Get OTP" onPress={fn} />), 'Get OTP');
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('Toggle and ListItem call onPress', () => {
    const a = jest.fn();
    const b = jest.fn();
    press(render(<Toggle label="Freeze" on={false} onPress={a} />), 'Freeze');
    press(render(<ListItem title="Row" onPress={b} />), 'Row');
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 1]);
  });
  it('PinPad submits only a full PIN', () => {
    const submit = jest.fn();
    press(render(<PinPad length={4} value="12" onChange={jest.fn()} onSubmit={submit} />), '✓');
    expect(submit).not.toHaveBeenCalled();
    press(render(<PinPad length={4} value="1234" onChange={jest.fn()} onSubmit={submit} />), '✓');
    expect(submit).toHaveBeenCalledTimes(1);
  });
});
