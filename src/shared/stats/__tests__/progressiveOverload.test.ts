import { roundToNearestPlate, suggestProgressiveOverload } from '../progressiveOverload';

describe('roundToNearestPlate', () => {
  it('rounds to the nearest 2.5kg', () => {
    expect(roundToNearestPlate(21)).toBe(20);
    expect(roundToNearestPlate(22.5)).toBe(22.5);
    expect(roundToNearestPlate(24)).toBe(25);
    expect(roundToNearestPlate(100)).toBe(100);
  });
});

describe('suggestProgressiveOverload', () => {
  it('suggests an increase when the top of the rep range was reached', () => {
    const suggestion = suggestProgressiveOverload({
      name: '哑铃卧推',
      previousWeightKg: 20,
      previousReps: 12,
      plannedRepsText: '10-12',
    });
    expect(suggestion.canIncrease).toBe(true);
    expect(suggestion.suggestedWeightKg).toBe(22.5);
    expect(suggestion.reason).toContain('22.5');
  });

  it('uses ~5% (rounded to a plate) when that exceeds the 2.5 minimum', () => {
    const suggestion = suggestProgressiveOverload({
      name: '深蹲',
      previousWeightKg: 100,
      previousReps: 10,
      plannedRepsText: '8-10',
    });
    expect(suggestion.suggestedWeightKg).toBe(105);
  });

  it('keeps the weight when the rep target was not reached', () => {
    const suggestion = suggestProgressiveOverload({
      name: '哑铃卧推',
      previousWeightKg: 20,
      previousReps: 8,
      plannedRepsText: '10-12',
    });
    expect(suggestion.canIncrease).toBe(false);
    expect(suggestion.suggestedWeightKg).toBe(20);
  });

  it('advises picking a working weight when there is no history', () => {
    const suggestion = suggestProgressiveOverload({
      name: '哑铃卧推',
      previousWeightKg: null,
      previousReps: null,
      plannedRepsText: '10-12',
    });
    expect(suggestion.suggestedWeightKg).toBeNull();
    expect(suggestion.canIncrease).toBe(false);
  });
});
