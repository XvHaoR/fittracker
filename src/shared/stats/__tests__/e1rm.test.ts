import { computeE1RM } from '../e1rm';

describe('computeE1RM', () => {
  it('applies the Epley formula', () => {
    expect(computeE1RM(100, 10)).toBeCloseTo(133.3, 1);
    expect(computeE1RM(60, 5)).toBe(70);
  });

  it('rejects out-of-range reps', () => {
    expect(computeE1RM(100, 0)).toBeNull();
    expect(computeE1RM(100, 16)).toBeNull();
  });

  it('rejects non-positive weight', () => {
    expect(computeE1RM(0, 10)).toBeNull();
    expect(computeE1RM(-5, 10)).toBeNull();
  });

  it('is higher for more reps at the same weight', () => {
    const high = computeE1RM(80, 12);
    const low = computeE1RM(80, 8);
    expect(high).not.toBeNull();
    expect(low).not.toBeNull();
    expect(high as number).toBeGreaterThan(low as number);
  });
});
