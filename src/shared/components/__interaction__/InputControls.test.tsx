import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { NumericWheel, Stepper, ValueField, WheelPicker } from '../InputControls';

describe('Stepper interaction', () => {
  it('increments and decrements the value via +/- buttons', () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(<Stepper value={10} onChange={onChange} suffix="次" />);
    fireEvent.press(getByLabelText('增加'));
    expect(onChange).toHaveBeenCalledWith(11);
    fireEvent.press(getByLabelText('减少'));
    expect(onChange).toHaveBeenCalledWith(9);
  });

  it('applies the step and preserves decimal precision', () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <Stepper value={20} onChange={onChange} step={2.5} decimals={1} suffix="kg" />
    );
    fireEvent.press(getByLabelText('增加'));
    expect(onChange).toHaveBeenCalledWith(22.5);
  });

  it('disables the minus button at min', () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(<Stepper value={1} onChange={onChange} min={1} max={5} />);
    expect(getByLabelText('减少').props.accessibilityState?.disabled).toBe(true);
    expect(getByLabelText('增加').props.accessibilityState?.disabled).toBe(false);
  });

  it('disables the plus button at max', () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(<Stepper value={5} onChange={onChange} min={1} max={5} />);
    expect(getByLabelText('增加').props.accessibilityState?.disabled).toBe(true);
  });

  it('clamps the value inside min/max on step-up', () => {
    const onChange = jest.fn();
    const { getByLabelText } = render(
      <Stepper value={49} onChange={onChange} min={0} max={50} step={2.5} />
    );
    fireEvent.press(getByLabelText('增加'));
    expect(onChange).toHaveBeenCalledWith(50);
  });

  it('shows the formatted value with the suffix unit', () => {
    const { getByText } = render(
      <Stepper value={22.5} onChange={() => {}} step={2.5} suffix="kg" />
    );
    expect(getByText(/22\.5/)).toBeTruthy();
  });
});

describe('WheelPicker interaction', () => {
  const ITEMS = ['1990', '1991', '1992', '1993', '1994'];

  it('commits a tapped item', () => {
    const onSelect = jest.fn();
    const { getByText } = render(
      <WheelPicker items={ITEMS} selectedIndex={2} onSelect={onSelect} testID="wheel" />
    );
    fireEvent.press(getByText('1994'));
    expect(onSelect).toHaveBeenCalledWith(4);
  });

  it('commits the snapped index on momentum scroll end', () => {
    const onSelect = jest.fn();
    const { getByTestId } = render(
      <WheelPicker
        items={ITEMS}
        selectedIndex={2}
        onSelect={onSelect}
        testID="wheel"
        itemHeight={44}
      />
    );
    const scroll = getByTestId('wheel-scroll');
    fireEvent(scroll, 'momentumScrollEnd', { nativeEvent: { contentOffset: { y: 44 * 3 } } });
    expect(onSelect).toHaveBeenCalledWith(3);
  });

  it('does not re-commit when the snapped index is unchanged', () => {
    const onSelect = jest.fn();
    const { getByTestId } = render(
      <WheelPicker
        items={ITEMS}
        selectedIndex={2}
        onSelect={onSelect}
        testID="wheel"
        itemHeight={44}
      />
    );
    const scroll = getByTestId('wheel-scroll');
    fireEvent(scroll, 'momentumScrollEnd', { nativeEvent: { contentOffset: { y: 44 * 2 } } });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('commits on slow drag end with near-zero velocity', () => {
    const onSelect = jest.fn();
    const { getByTestId } = render(
      <WheelPicker
        items={ITEMS}
        selectedIndex={0}
        onSelect={onSelect}
        testID="wheel"
        itemHeight={44}
      />
    );
    const scroll = getByTestId('wheel-scroll');
    fireEvent(scroll, 'scrollEndDrag', {
      nativeEvent: { contentOffset: { y: 44 * 4 }, velocity: { y: 0.05 } },
    });
    expect(onSelect).toHaveBeenCalledWith(4);
  });

  it('defers fast fling to momentum end (no commit on drag end)', () => {
    const onSelect = jest.fn();
    const { getByTestId } = render(
      <WheelPicker
        items={ITEMS}
        selectedIndex={0}
        onSelect={onSelect}
        testID="wheel"
        itemHeight={44}
      />
    );
    const scroll = getByTestId('wheel-scroll');
    fireEvent(scroll, 'scrollEndDrag', {
      nativeEvent: { contentOffset: { y: 44 * 3 }, velocity: { y: 2 } },
    });
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('NumericWheel interaction', () => {
  it('commits a tapped value', () => {
    const onChange = jest.fn();
    const { getByText } = render(
      <NumericWheel
        value={170}
        onChange={onChange}
        min={100}
        max={250}
        step={1}
        suffix="cm"
        testID="nw"
      />
    );
    fireEvent.press(getByText('190 cm'));
    expect(onChange).toHaveBeenCalledWith(190);
  });

  it('commits the snapped value on momentum scroll end', () => {
    const onChange = jest.fn();
    const { getByTestId } = render(
      <NumericWheel
        value={170}
        onChange={onChange}
        min={100}
        max={250}
        step={1}
        suffix="cm"
        testID="nw"
      />
    );
    const scroll = getByTestId('nw-scroll');
    // index 60 → 100 + 60 = 160 cm
    fireEvent(scroll, 'momentumScrollEnd', { nativeEvent: { contentOffset: { y: 44 * 60 } } });
    expect(onChange).toHaveBeenCalledWith(160);
  });

  it('commits float-step values without drift', () => {
    const onChange = jest.fn();
    const { getByTestId } = render(
      <NumericWheel
        value={0}
        onChange={onChange}
        min={20}
        max={100}
        step={0.5}
        decimals={1}
        suffix="kg"
        testID="nw"
      />
    );
    const scroll = getByTestId('nw-scroll');
    // index 1 → 20 + 0.5 = 20.5 kg
    fireEvent(scroll, 'momentumScrollEnd', { nativeEvent: { contentOffset: { y: 44 * 1 } } });
    expect(onChange).toHaveBeenCalledWith(20.5);
  });

  it('uses a compact item height for large ranges', () => {
    const onChange = jest.fn();
    const { getByTestId } = render(
      <NumericWheel
        value={0}
        onChange={onChange}
        min={20}
        max={300}
        step={0.5}
        suffix="kg"
        testID="nw"
      />
    );
    const scroll = getByTestId('nw-scroll');
    // count = 561 (>200) → itemHeight 36 → index 100 → 20 + 50 = 70.0 kg
    fireEvent(scroll, 'momentumScrollEnd', { nativeEvent: { contentOffset: { y: 36 * 100 } } });
    expect(onChange).toHaveBeenCalledWith(70);
  });
});

describe('ValueField interaction (tap value → input + wheel sheet)', () => {
  it('opens a sheet on tap and commits a typed value', () => {
    const onChange = jest.fn();
    const { getByText, getByPlaceholderText } = render(
      <ValueField
        label="完成次数"
        value={10}
        onChange={onChange}
        min={0}
        max={100}
        step={1}
        suffix="次"
        testID="vf"
      />
    );
    fireEvent.press(getByText('10 次'));
    const input = getByPlaceholderText('直接输入数值');
    fireEvent.changeText(input, '15');
    fireEvent.press(getByText('确定'));
    expect(onChange).toHaveBeenCalledWith(15);
  });

  it('commits a wheel selection made inside the sheet', () => {
    const onChange = jest.fn();
    const { getByText, getByTestId } = render(
      <ValueField
        label="完成次数"
        value={10}
        onChange={onChange}
        min={0}
        max={100}
        step={1}
        suffix="次"
        testID="vf"
      />
    );
    fireEvent.press(getByText('10 次'));
    const scroll = getByTestId('vf-sheet-scroll');
    // 101 items (0..100) → itemHeight 44 → index 12 → 12 次
    fireEvent(scroll, 'momentumScrollEnd', { nativeEvent: { contentOffset: { y: 44 * 12 } } });
    fireEvent.press(getByText('确定'));
    expect(onChange).toHaveBeenCalledWith(12);
  });

  it('shows a placeholder when the value is unset', () => {
    const { getByText } = render(
      <ValueField
        label="完成次数"
        value={0}
        onChange={() => {}}
        min={0}
        max={100}
        step={1}
        suffix="次"
      />
    );
    expect(getByText('未填写')).toBeTruthy();
  });
});
