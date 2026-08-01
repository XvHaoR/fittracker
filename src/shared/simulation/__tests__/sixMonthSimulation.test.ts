import { PerformanceRow } from '../../stats/types';
import {
  computeE1RM,
  computeExerciseSummaries,
  computeRowVolume,
  computeStreak,
  detectNewPRs,
  parseReps,
  roundToNearestPlate,
  suggestProgressiveOverload,
  sumVolumeForPeriod,
  weeklyVolumeSeries,
} from '../../stats';
import { eachDateBetween, shiftDateStr } from '../../utils';

const END_DATE = '2026-08-01';

/** Deterministic PRNG so the simulation is reproducible. */
function mulberry32(seed: number) {
  return function next() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ExerciseTemplate {
  name: string;
  repsRange: [number, number];
  startWeight: number; // 0 => bodyweight (weight kept null)
}

const EXERCISES_BY_FOCUS: Record<string, ExerciseTemplate[]> = {
  upper_body: [
    { name: '哑铃卧推', repsRange: [8, 12], startWeight: 20 },
    { name: '坐姿划船', repsRange: [10, 12], startWeight: 30 },
    { name: '哑铃肩推', repsRange: [8, 10], startWeight: 12 },
  ],
  lower_body: [
    { name: '杯式深蹲', repsRange: [10, 12], startWeight: 40 },
    { name: '罗马尼亚硬拉', repsRange: [8, 10], startWeight: 35 },
  ],
  full_body: [
    { name: '哑铃深蹲推举', repsRange: [8, 10], startWeight: 25 },
    { name: '俯卧撑', repsRange: [12, 15], startWeight: 0 }, // bodyweight → weight null
    { name: '平板支撑', repsRange: [40, 60], startWeight: 0 }, // time-based → "40-60秒"
  ],
};

const FOCUS_PATTERN = ['full_body', 'run', 'upper_body', 'run', 'lower_body', 'recovery', 'rest'];

interface Completion {
  id: string;
  date: string;
  type: 'as_planned' | 'skipped';
  exercises: PerformanceRow[];
}

function buildSixMonthDataset(seed: number) {
  const rand = mulberry32(seed);
  const startDate = shiftDateStr(END_DATE, -182);
  const days = eachDateBetween(startDate, END_DATE);

  const completions: Completion[] = [];
  const runs: string[] = [];
  const weightMap = new Map<string, number>();
  for (const list of Object.values(EXERCISES_BY_FOCUS)) {
    for (const ex of list) {
      if (ex.startWeight > 0) weightMap.set(ex.name, ex.startWeight);
    }
  }

  days.forEach((date, i) => {
    const focus = FOCUS_PATTERN[i % FOCUS_PATTERN.length];
    const roll = rand();

    if (roll < 0.12) {
      return; // no-show: no completion, no streak credit
    }
    if (roll < 0.27) {
      completions.push({ id: `c-skip-${i}`, date, type: 'skipped', exercises: [] });
      return;
    }
    if (focus === 'run') {
      if (rand() < 0.75) runs.push(date);
      return;
    }
    if (focus === 'recovery' || focus === 'rest') {
      completions.push({ id: `c-rest-${i}`, date, type: 'as_planned', exercises: [] });
      return;
    }

    const completionId = `c-${i}`;
    const exercises: PerformanceRow[] = [];
    for (const ex of EXERCISES_BY_FOCUS[focus]) {
      const isTimeBased = ex.repsRange[1] > 30;
      const reps = isTimeBased
        ? `${ex.repsRange[0]}-${ex.repsRange[1]}秒`
        : rand() < 0.75
          ? String(ex.repsRange[1])
          : String(ex.repsRange[0] + Math.floor(rand() * (ex.repsRange[1] - ex.repsRange[0])));
      const sets = 3 + Math.floor(rand() * 2);
      const weight = weightMap.get(ex.name);

      exercises.push({
        id: `ep-${i}-${ex.name}`,
        workoutCompletionId: completionId,
        name: ex.name,
        category: 'strength',
        sets,
        repsText: reps,
        weightKg: weight === undefined ? null : weight,
        completedDate: date,
      });

      // Progressive overload: hitting the top of the range bumps the next working weight.
      if (weight !== undefined && reps === String(ex.repsRange[1])) {
        weightMap.set(ex.name, roundToNearestPlate(weight + 2.5));
      }
    }
    // Occasionally a partial workout (last exercise skipped).
    if (rand() < 0.15 && exercises.length > 1) {
      exercises.pop();
    }
    completions.push({
      id: completionId,
      date,
      type: exercises.length > 0 ? 'as_planned' : 'skipped',
      exercises,
    });
  });

  const allRows = completions.flatMap(c => c.exercises);
  const activeDates = [
    ...new Set([...completions.filter(c => c.type !== 'skipped').map(c => c.date), ...runs]),
  ];
  return { allRows, activeDates, completions };
}

// 12+ 个固定种子，每轮都跑完整不变量断言（多轮回归）。
const SEEDS = [1, 7, 42, 99, 20260101, 20260801, 314159, 271828, 55555, 123456789, 987654, 777];

describe.each(SEEDS)('six-month usage simulation — round seed %i', seed => {
  const { allRows, activeDates, completions } = buildSixMonthDataset(seed);

  it('produces a non-trivial dataset', () => {
    expect(allRows.length).toBeGreaterThan(100);
    expect(activeDates.length).toBeGreaterThan(80);
    expect(completions.some(c => c.type === 'skipped')).toBe(true);
    expect(completions.some(c => c.type === 'as_planned' && c.exercises.length === 0)).toBe(true);
  });

  it('every computed value is finite and non-negative (no NaN / Infinity / negatives)', () => {
    for (const summary of computeExerciseSummaries(allRows)) {
      expect(Number.isFinite(summary.totalSets)).toBe(true);
      expect(Number.isFinite(summary.totalReps)).toBe(true);
      expect(summary.totalSets).toBeGreaterThanOrEqual(0);
      expect(summary.totalReps).toBeGreaterThanOrEqual(0);
      for (const best of [summary.bestWeight, summary.maxRepsAtWeight]) {
        if (best) {
          expect(Number.isFinite(best.weight)).toBe(true);
          expect(best.weight).toBeGreaterThan(0);
        }
      }
      if (summary.bestE1RM) {
        expect(Number.isFinite(summary.bestE1RM.e1rm)).toBe(true);
        expect(summary.bestE1RM.e1rm).toBeGreaterThan(0);
      }
      if (summary.bestVolume) {
        expect(Number.isFinite(summary.bestVolume.volume)).toBe(true);
        expect(summary.bestVolume.volume).toBeGreaterThan(0);
      }
    }
  });

  it('summaries match an independent brute-force scan', () => {
    const summaries = computeExerciseSummaries(allRows);
    const byName = new Map<string, PerformanceRow[]>();
    for (const row of allRows) {
      const list = byName.get(row.name) || [];
      list.push(row);
      byName.set(row.name, list);
    }

    for (const [name, rows] of byName) {
      const summary = summaries.find(s => s.name === name)!;

      const bruteMaxWeight = rows.reduce((max, r) => Math.max(max, r.weightKg ?? 0), 0);
      expect(summary.bestWeight?.weight ?? 0).toBe(bruteMaxWeight);

      let bruteMaxE1rm = 0;
      let bruteMaxVolume = 0;
      for (const r of rows) {
        const reps = parseReps(r.repsText);
        const e = r.weightKg && reps ? computeE1RM(r.weightKg, reps) : null;
        if (e !== null) bruteMaxE1rm = Math.max(bruteMaxE1rm, e);
        bruteMaxVolume = Math.max(bruteMaxVolume, computeRowVolume(r));
      }
      expect(summary.bestE1RM?.e1rm ?? 0).toBeCloseTo(bruteMaxE1rm, 5);
      expect(summary.bestVolume?.volume ?? 0).toBe(bruteMaxVolume);
    }
  });

  it('e1RM never exceeds 1.5× weight (reps cap at 15)', () => {
    for (const summary of computeExerciseSummaries(allRows)) {
      if (summary.bestE1RM) {
        const ratio = summary.bestE1RM.e1rm / summary.bestE1RM.weight;
        expect(ratio).toBeGreaterThanOrEqual(1);
        expect(ratio).toBeLessThanOrEqual(1.5);
      }
    }
  });

  it('detectNewPRs is idempotent w.r.t. including the new completion (re-save safety)', () => {
    const withExercises = completions.filter(c => c.exercises.length > 0);
    for (const completion of withExercises) {
      const newly = completion.exercises;
      const allIncluding = allRows;
      const allExcluding = allRows.filter(r => r.workoutCompletionId !== completion.id);
      const a = detectNewPRs(allIncluding, newly);
      const b = detectNewPRs(allExcluding, newly);
      expect(a).toEqual(b);
    }
  });

  it('a re-save that edits weight down below history reports no PR', () => {
    const history = [
      makeRow({
        workoutCompletionId: 'h1',
        weightKg: 20,
        repsText: '10',
        completedDate: '2026-07-01',
      }),
    ];
    const editedUp = [
      makeRow({
        workoutCompletionId: 'c1',
        weightKg: 25,
        repsText: '10',
        completedDate: '2026-07-10',
      }),
    ];
    expect(detectNewPRs([...history, ...editedUp], editedUp).some(h => h.metric === 'weight')).toBe(
      true
    );

    const editedDown = [
      makeRow({
        workoutCompletionId: 'c1',
        weightKg: 18,
        repsText: '10',
        completedDate: '2026-07-10',
      }),
    ];
    expect(detectNewPRs([...history, ...editedDown], editedDown)).toEqual([]);
  });

  it('streak matches a manual day-by-day count', () => {
    const active = new Set(activeDates);
    let expected = 0;
    let cursor = active.has(END_DATE) ? END_DATE : shiftDateStr(END_DATE, -1);
    while (active.has(cursor)) {
      expected++;
      cursor = shiftDateStr(cursor, -1);
    }
    expect(computeStreak(activeDates, END_DATE)).toBe(expected);
  });

  it('weekly volume series conserves total volume over its window', () => {
    const series = weeklyVolumeSeries(allRows, END_DATE, 12);
    const seriesTotal = series.reduce((sum, point) => sum + point.volume, 0);
    const windowStart = series[0].weekStart;
    const direct = sumVolumeForPeriod(allRows, windowStart, END_DATE);
    expect(seriesTotal).toBeCloseTo(direct, 5);
  });

  it('progressive overload suggestions are always valid', () => {
    for (const row of allRows) {
      if (!row.weightKg || row.weightKg <= 0) continue;
      const suggestion = suggestProgressiveOverload({
        name: row.name,
        previousWeightKg: row.weightKg,
        previousReps: parseReps(row.repsText),
        plannedRepsText: row.repsText,
      });
      expect(Number.isFinite(suggestion.suggestedWeightKg ?? 0)).toBe(true);
      if (suggestion.suggestedWeightKg !== null) {
        expect(suggestion.suggestedWeightKg).toBeGreaterThan(0);
        const plates = suggestion.suggestedWeightKg / 2.5;
        expect(Math.abs(plates - Math.round(plates))).toBeLessThan(1e-9);
        if (suggestion.canIncrease) {
          expect(suggestion.suggestedWeightKg).toBeGreaterThan(row.weightKg);
        }
      }
    }
  });

  it('handles degenerate exercise rows without NaN or crashes', () => {
    const rows: PerformanceRow[] = [
      makeRow({ weightKg: null, sets: null, repsText: null }),
      makeRow({ weightKg: 0, sets: 3, repsText: '10' }),
      makeRow({ weightKg: 20, sets: null, repsText: '10' }),
      makeRow({ weightKg: 20, sets: 3, repsText: '60秒' }),
      makeRow({ weightKg: 20, sets: 3, repsText: '' }),
      makeRow({ weightKg: 20, sets: 3, repsText: '16' }),
      makeRow({ weightKg: 20, sets: 3, repsText: '1' }),
      makeRow({ weightKg: 999999, sets: 99, repsText: '15' }),
    ];
    const [summary] = computeExerciseSummaries(rows);
    expect(Number.isFinite(summary.bestE1RM?.e1rm ?? 0)).toBe(true);
    expect(Number.isFinite(summary.bestVolume?.volume ?? 0)).toBe(true);
    expect(summary.bestWeight?.weight).toBe(999999);
    expect(summary.bestE1RM?.e1rm).toBeCloseTo(999999 * (1 + 15 / 30), 1);
  });

  it('eachDateBetween / shiftDateStr stay consistent across the whole window', () => {
    const startDate = shiftDateStr(END_DATE, -182);
    const days = eachDateBetween(startDate, END_DATE);
    for (let i = 0; i < days.length; i++) {
      expect(days[i]).toBe(shiftDateStr(startDate, i));
      expect(days[i]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(days[days.length - 1]).toBe(END_DATE);
  });

  it('a 28-day plan crosses month boundaries with valid, monotonic dates', () => {
    const start = '2026-01-31';
    const plan = Array.from({ length: 28 }, (_, i) => shiftDateStr(start, i));
    expect(plan[1]).toBe('2026-02-01');
    expect(plan[27]).toBe('2026-02-27');
    for (let i = 1; i < plan.length; i++) {
      expect(plan[i]).toBe(shiftDateStr(plan[i - 1], 1));
    }
  });
});

function makeRow(partial: Partial<PerformanceRow>): PerformanceRow {
  return {
    id: 'r',
    workoutCompletionId: 'c',
    name: '哑铃卧推',
    category: 'strength',
    sets: 3,
    repsText: '10',
    weightKg: 20,
    completedDate: '2026-07-30',
    ...partial,
  };
}
