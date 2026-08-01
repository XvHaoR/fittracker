import { PerformanceRow } from '../types';
import { computeExerciseSummaries, detectNewPRs } from '../pr';

function row(partial: Partial<PerformanceRow>): PerformanceRow {
  return {
    id: '1',
    workoutCompletionId: 'c1',
    name: '哑铃卧推',
    category: 'strength',
    sets: 3,
    repsText: '10',
    weightKg: 20,
    completedDate: '2026-07-30',
    ...partial,
  };
}

describe('computeExerciseSummaries', () => {
  it('groups by exercise and derives PR records', () => {
    const rows = [
      row({
        id: 'a',
        workoutCompletionId: 'c1',
        weightKg: 20,
        repsText: '10',
        sets: 3,
        completedDate: '2026-07-20',
      }),
      row({
        id: 'b',
        workoutCompletionId: 'c2',
        weightKg: 25,
        repsText: '8',
        sets: 4,
        completedDate: '2026-07-25',
      }),
      row({
        id: 'c',
        workoutCompletionId: 'c3',
        name: '深蹲',
        weightKg: 60,
        repsText: '5',
        sets: 5,
        completedDate: '2026-07-22',
      }),
    ];

    const summaries = computeExerciseSummaries(rows);
    expect(summaries).toHaveLength(2);

    const bench = summaries.find(s => s.name === '哑铃卧推')!;
    expect(bench.totalSets).toBe(7);
    expect(bench.totalReps).toBe(62); // 3*10 + 4*8
    expect(bench.lastLoggedDate).toBe('2026-07-25');
    expect(bench.bestWeight).toEqual({ weight: 25, reps: 8, date: '2026-07-25' });
    expect(bench.bestE1RM?.e1rm).toBeCloseTo(25 * (1 + 8 / 30), 1);
    expect(bench.bestVolume?.volume).toBe(800); // 25*8*4
    expect(bench.maxRepsAtWeight).toEqual({ weight: 25, reps: 8, date: '2026-07-25' });
  });

  it('keeps the heaviest weight even when a lighter weight had more reps', () => {
    const rows = [
      row({ weightKg: 20, repsText: '12', completedDate: '2026-07-01' }),
      row({ weightKg: 30, repsText: '3', completedDate: '2026-07-02' }),
    ];
    const [summary] = computeExerciseSummaries(rows);
    expect(summary.bestWeight?.weight).toBe(30);
    expect(summary.maxRepsAtWeight?.weight).toBe(30);
    expect(summary.maxRepsAtWeight?.reps).toBe(3);
  });
});

describe('detectNewPRs', () => {
  it('flags a new weight, e1RM and volume record', () => {
    const history = [
      row({
        workoutCompletionId: 'c1',
        weightKg: 20,
        repsText: '10',
        sets: 3,
        completedDate: '2026-07-20',
      }),
      row({
        workoutCompletionId: 'c2',
        weightKg: 25,
        repsText: '8',
        sets: 4,
        completedDate: '2026-07-25',
      }),
    ];
    const newly = [
      row({
        workoutCompletionId: 'c3',
        weightKg: 30,
        repsText: '10',
        sets: 3,
        completedDate: '2026-07-30',
      }),
    ];

    const hits = detectNewPRs([...history, ...newly], newly);
    expect(hits.map(h => h.metric).sort()).toEqual(['e1rm', 'volume', 'weight']);
    expect(hits.find(h => h.metric === 'weight')?.value).toBe(30);
    expect(hits.find(h => h.metric === 'e1rm')?.previousBest).toBeCloseTo(25 * (1 + 8 / 30), 1);
  });

  it('returns no hits when the new effort is below the bests', () => {
    const history = [
      row({
        workoutCompletionId: 'c1',
        weightKg: 25,
        repsText: '8',
        sets: 4,
        completedDate: '2026-07-20',
      }),
    ];
    const newly = [
      row({
        workoutCompletionId: 'c2',
        weightKg: 20,
        repsText: '10',
        sets: 3,
        completedDate: '2026-07-30',
      }),
    ];
    expect(detectNewPRs([...history, ...newly], newly)).toEqual([]);
  });

  it('excludes the newly added completion from history (re-save safety)', () => {
    const all = [
      row({
        workoutCompletionId: 'c1',
        weightKg: 20,
        repsText: '10',
        sets: 3,
        completedDate: '2026-07-20',
      }),
      row({
        workoutCompletionId: 'c9',
        weightKg: 30,
        repsText: '10',
        sets: 3,
        completedDate: '2026-07-30',
      }),
    ];
    const newly = [all[1]];
    const hits = detectNewPRs(all, newly);
    // History (excluding c9) has best weight 20 → 30 is still a new weight PR.
    expect(hits.find(h => h.metric === 'weight')).toBeTruthy();
  });

  it('dedupes the same metric per session keeping the max', () => {
    const history = [
      row({
        workoutCompletionId: 'c1',
        weightKg: 20,
        repsText: '10',
        sets: 3,
        completedDate: '2026-07-20',
      }),
    ];
    const newly = [
      row({
        workoutCompletionId: 'c2',
        id: 'a',
        weightKg: 30,
        repsText: '10',
        sets: 3,
        completedDate: '2026-07-30',
      }),
      row({
        workoutCompletionId: 'c2',
        id: 'b',
        weightKg: 32,
        repsText: '10',
        sets: 3,
        completedDate: '2026-07-30',
      }),
    ];
    const hits = detectNewPRs([...history, ...newly], newly);
    const weightHits = hits.filter(h => h.metric === 'weight');
    expect(weightHits).toHaveLength(1);
    expect(weightHits[0].value).toBe(32);
  });
});
