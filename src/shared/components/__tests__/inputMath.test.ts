import { clampValue, decimalPlaces, stepperRound } from '../inputMath';

describe('stepperRound', () => {
  it('kills float drift', () => {
    expect(stepperRound(0.1 + 0.2, 0.1)).toBe(0.3);
    expect(stepperRound(4.9999, 0.5)).toBe(5);
    expect(stepperRound(2.5, 2.5)).toBe(2.5);
    expect(stepperRound(20 + 2.5, 2.5)).toBe(22.5);
  });

  it('respects explicit decimals', () => {
    expect(stepperRound(1.234, 1, 1)).toBe(1.2);
  });
});

describe('clampValue', () => {
  it('clamps on both sides', () => {
    expect(clampValue(5, 0, 10)).toBe(5);
    expect(clampValue(-1, 0, 10)).toBe(0);
    expect(clampValue(11, 0, 10)).toBe(10);
  });

  it('returns min when max < min', () => {
    expect(clampValue(5, 10, 3)).toBe(10);
  });
});

describe('decimalPlaces', () => {
  it('derives decimal count from the step', () => {
    expect(decimalPlaces(2.5)).toBe(1);
    expect(decimalPlaces(0.5)).toBe(1);
    expect(decimalPlaces(0.25)).toBe(2);
    expect(decimalPlaces(1)).toBe(0);
    expect(decimalPlaces(50)).toBe(0);
  });

  it('handles exponent notation', () => {
    expect(decimalPlaces(1e-7)).toBe(7);
  });
});
