import { GoalProfile } from '../../types/database';
import { parsePositiveNumber, resolveNutritionTargets } from '../goals';

describe('resolveNutritionTargets', () => {
  it('falls back to defaults when no goal exists', () => {
    expect(resolveNutritionTargets(null)).toEqual({
      calorieGoal: 2000,
      waterGoal: 2500,
      proteinGoal: 150,
    });
  });

  it('reads targets from the active goal profile', () => {
    const goal = {
      target_calorie_strategy: '1900',
      target_water_ml: 3000,
      target_protein_g: 140,
    } as GoalProfile;
    expect(resolveNutritionTargets(goal)).toEqual({
      calorieGoal: 1900,
      waterGoal: 3000,
      proteinGoal: 140,
    });
  });

  it('falls back per-field when a target is missing, zero, or non-numeric', () => {
    const goal = { target_water_ml: 0, target_protein_g: 200 } as GoalProfile;
    const targets = resolveNutritionTargets(goal);
    expect(targets.calorieGoal).toBe(2000);
    expect(targets.waterGoal).toBe(2500);
    expect(targets.proteinGoal).toBe(200);
  });

  it('treats a non-numeric calorie strategy as missing', () => {
    const goal = { target_calorie_strategy: 'balanced' } as GoalProfile;
    expect(resolveNutritionTargets(goal).calorieGoal).toBe(2000);
  });
});

describe('parsePositiveNumber', () => {
  it('parses trimmed numeric strings', () => {
    expect(parsePositiveNumber(' 42 ')).toBe(42);
    expect(parsePositiveNumber('1.5')).toBe(1.5);
  });

  it('returns null for invalid input', () => {
    expect(parsePositiveNumber('abc')).toBeNull();
    expect(parsePositiveNumber('')).toBeNull();
    expect(parsePositiveNumber('-5')).toBeNull();
    expect(parsePositiveNumber(0)).toBeNull();
    expect(parsePositiveNumber(null)).toBeNull();
  });
});
