import { PerformanceRow } from './types';
import { parseReps } from './reps';

export interface SessionPrefill {
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
}

/**
 * Map exercise name → its most recent logged row. `rows` must be ordered by
 * completedDate ASC (ExerciseStatsService already returns them that way), so a
 * later row simply overwrites the earlier one for the same name.
 */
export function buildLastSessionMap(rows: PerformanceRow[]): Map<string, PerformanceRow> {
  const map = new Map<string, PerformanceRow>();
  for (const row of rows) {
    const name = row.name?.trim();
    if (!name) continue;
    map.set(name, row);
  }
  return map;
}

export function toPrefill(row: PerformanceRow): SessionPrefill {
  return { sets: row.sets, reps: parseReps(row.repsText), weightKg: row.weightKg };
}

/** Human label like "上次 20kg × 12" for the one-tap fill chip. */
export function formatPrefillLabel(prefill: SessionPrefill): string | null {
  const weight =
    prefill.weightKg != null && prefill.weightKg > 0
      ? `${Number.isInteger(prefill.weightKg) ? prefill.weightKg : prefill.weightKg.toFixed(1)}kg`
      : null;
  const reps = prefill.reps != null && prefill.reps > 0 ? prefill.reps : null;
  if (weight && reps) return `上次 ${weight} × ${reps}`;
  if (weight) return `上次 ${weight}`;
  if (reps) return `上次 ${reps}`;
  return null;
}
