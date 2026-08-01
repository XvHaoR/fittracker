import { PerformanceRow, ExercisePRSummary, PRHit, BestRecord } from './types';
import { computeE1RM } from './e1rm';
import { computeRowVolume } from './volume';
import { parseReps } from './reps';

/** Aggregate per-exercise PR/volume summaries from all logged rows. */
export function computeExerciseSummaries(rows: PerformanceRow[]): ExercisePRSummary[] {
  const byName = new Map<string, PerformanceRow[]>();
  for (const row of rows) {
    if (!row.name) continue;
    const list = byName.get(row.name) || [];
    list.push(row);
    byName.set(row.name, list);
  }
  const summaries: ExercisePRSummary[] = [];
  for (const [name, list] of byName) {
    summaries.push(buildSummary(name, list));
  }
  return summaries;
}

function buildSummary(name: string, rows: PerformanceRow[]): ExercisePRSummary {
  let totalSets = 0;
  let totalReps = 0;
  let lastLoggedDate: string | null = null;
  let bestWeight: BestRecord | null = null;
  let bestE1RM: ExercisePRSummary['bestE1RM'] = null;
  let bestVolume: ExercisePRSummary['bestVolume'] = null;
  let maxRepsAtWeight: BestRecord | null = null;

  for (const row of rows) {
    const reps = parseReps(row.repsText);
    totalSets += row.sets && row.sets > 0 ? row.sets : 0;
    if (row.sets && row.sets > 0 && reps) {
      totalReps += row.sets * reps;
    }
    if (!lastLoggedDate || row.completedDate > lastLoggedDate) {
      lastLoggedDate = row.completedDate;
    }

    const weight = row.weightKg;
    if (weight && weight > 0) {
      if (!bestWeight || weight > bestWeight.weight) {
        bestWeight = { weight, reps: reps || 0, date: row.completedDate };
      }
      if (
        !maxRepsAtWeight ||
        weight > maxRepsAtWeight.weight ||
        (weight === maxRepsAtWeight.weight && (reps || 0) > maxRepsAtWeight.reps)
      ) {
        maxRepsAtWeight = { weight, reps: reps || 0, date: row.completedDate };
      }
    }

    if (weight && reps) {
      const e1rm = computeE1RM(weight, reps);
      if (e1rm !== null && (!bestE1RM || e1rm > bestE1RM.e1rm)) {
        bestE1RM = { e1rm, weight, reps, date: row.completedDate };
      }
    }

    const volume = computeRowVolume(row);
    if (volume > 0 && (!bestVolume || volume > bestVolume.volume)) {
      bestVolume = { volume, sets: row.sets || 0, date: row.completedDate };
    }
  }

  return {
    name,
    category: rows[0]?.category ?? null,
    totalSets,
    totalReps,
    lastLoggedDate,
    bestWeight,
    bestE1RM,
    bestVolume,
    maxRepsAtWeight,
  };
}

/**
 * Detect PRs among `newlyAddedRows` relative to `allRows`.
 * History is built from allRows excluding the newly added completion(s), so a
 * re-save of the same workout never counts as a PR against itself.
 */
export function detectNewPRs(allRows: PerformanceRow[], newlyAddedRows: PerformanceRow[]): PRHit[] {
  if (newlyAddedRows.length === 0) {
    return [];
  }
  const newCompletionIds = new Set(newlyAddedRows.map(r => r.workoutCompletionId));
  const history = allRows.filter(r => !newCompletionIds.has(r.workoutCompletionId));
  const previous = new Map<string, ExercisePRSummary>();
  for (const summary of computeExerciseSummaries(history)) {
    previous.set(summary.name, summary);
  }

  const hits: PRHit[] = [];
  for (const row of newlyAddedRows) {
    const prev = previous.get(row.name);
    const weight = row.weightKg;
    const reps = parseReps(row.repsText);
    const e1rm = weight && reps ? computeE1RM(weight, reps) : null;
    const volume = computeRowVolume(row);

    if (weight && weight > 0 && (!prev?.bestWeight || weight > prev.bestWeight.weight)) {
      hits.push({
        name: row.name,
        metric: 'weight',
        value: weight,
        previousBest: prev?.bestWeight?.weight ?? null,
        date: row.completedDate,
      });
    }
    if (e1rm !== null && (!prev?.bestE1RM || e1rm > prev.bestE1RM.e1rm)) {
      hits.push({
        name: row.name,
        metric: 'e1rm',
        value: e1rm,
        previousBest: prev?.bestE1RM?.e1rm ?? null,
        date: row.completedDate,
      });
    }
    if (volume > 0 && (!prev?.bestVolume || volume > prev.bestVolume.volume)) {
      hits.push({
        name: row.name,
        metric: 'volume',
        value: volume,
        previousBest: prev?.bestVolume?.volume ?? null,
        date: row.completedDate,
      });
    }
  }

  // Dedupe same name+metric within this session, keeping the strongest hit.
  const seen = new Map<string, PRHit>();
  for (const hit of hits) {
    const key = `${hit.name}:${hit.metric}`;
    const existing = seen.get(key);
    if (!existing || hit.value > existing.value) {
      seen.set(key, hit);
    }
  }
  return [...seen.values()];
}
