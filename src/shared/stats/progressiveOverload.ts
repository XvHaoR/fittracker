import { OverloadSuggestion } from './types';
import { parseReps } from './reps';

export function roundToNearestPlate(weightKg: number, plate: number = 2.5): number {
  return Math.round(weightKg / plate) * plate;
}

export interface OverloadInput {
  name: string;
  previousWeightKg: number | null;
  previousReps: number | null;
  plannedRepsText: string | null;
}

/**
 * Progressive overload suggestion: if the previous session hit the top of the
 * planned rep range, bump the weight (+2.5kg minimum, else ~5% rounded to a plate).
 * Otherwise suggest keeping the same weight.
 */
export function suggestProgressiveOverload(input: OverloadInput): OverloadSuggestion {
  const { name, previousWeightKg, previousReps, plannedRepsText } = input;
  const base: OverloadSuggestion = {
    name,
    previousWeightKg,
    previousReps,
    plannedRepsText,
    suggestedWeightKg: null,
    canIncrease: false,
    reason: '',
  };

  if (!previousWeightKg || previousWeightKg <= 0) {
    return { ...base, reason: '先选一个能完成目标次数的重量。' };
  }

  const targetReps = plannedRepsText ? parseReps(plannedRepsText) : null;
  const reachedTarget = targetReps !== null && previousReps !== null && previousReps >= targetReps;

  if (reachedTarget) {
    const increment = Math.max(2.5, roundToNearestPlate(previousWeightKg * 0.05));
    const suggested = roundToNearestPlate(previousWeightKg + increment);
    return {
      ...base,
      suggestedWeightKg: suggested,
      canIncrease: true,
      reason: `上次完成 ${previousReps} 次已达 ${targetReps} 次目标，建议下次加到 ${suggested} kg。`,
    };
  }

  return {
    ...base,
    suggestedWeightKg: previousWeightKg,
    reason:
      targetReps !== null
        ? `上次 ${previousReps ?? '--'} 次未达 ${targetReps} 次目标，建议维持 ${previousWeightKg} kg。`
        : `建议维持 ${previousWeightKg} kg，把动作质量做扎实。`,
  };
}
