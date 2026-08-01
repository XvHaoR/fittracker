/**
 * Estimate one-rep max using the Epley formula: weight * (1 + reps / 30).
 * Only valid for 1..15 reps; returns null otherwise.
 */
export function computeE1RM(weightKg: number, reps: number): number | null {
  if (!Number.isFinite(weightKg) || weightKg <= 0) {
    return null;
  }
  if (!Number.isFinite(reps) || reps < 1 || reps > 15) {
    return null;
  }
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}
