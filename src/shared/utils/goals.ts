import { GoalProfile } from '../types/database';
import { DEFAULT_CALORIE_GOAL, DEFAULT_PROTEIN_GOAL_G, DEFAULT_WATER_GOAL_ML } from '../constants';

export interface NutritionTargets {
  calorieGoal: number;
  waterGoal: number;
  proteinGoal: number;
}

export function parsePositiveNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
  if (typeof value !== 'string') return null;
  const parsed = Number.parseFloat(value.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Resolve the day's nutrition targets from the active goal profile, falling back
 * to app defaults when the goal is missing or a target isn't set.
 * Note: `target_calorie_strategy` holds a numeric calorie string (e.g. "1900").
 */
export function resolveNutritionTargets(goal: GoalProfile | null): NutritionTargets {
  return {
    calorieGoal: parsePositiveNumber(goal?.target_calorie_strategy ?? null) ?? DEFAULT_CALORIE_GOAL,
    waterGoal:
      goal?.target_water_ml && goal.target_water_ml > 0
        ? goal.target_water_ml
        : DEFAULT_WATER_GOAL_ML,
    proteinGoal:
      goal?.target_protein_g && goal.target_protein_g > 0
        ? goal.target_protein_g
        : DEFAULT_PROTEIN_GOAL_G,
  };
}
