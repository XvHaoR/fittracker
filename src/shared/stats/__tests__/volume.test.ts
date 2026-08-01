import { PerformanceRow } from '../types';
import {
  computeRowVolume,
  computeSetVolume,
  dailyVolumeSeries,
  sumVolumeForPeriod,
  weeklyVolumeSeries,
} from '../volume';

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

describe('computeSetVolume', () => {
  it('multiplies weight × reps × sets', () => {
    expect(computeSetVolume(20, 10, 3)).toBe(600);
  });

  it('returns 0 when any value is missing or zero', () => {
    expect(computeSetVolume(null, 10, 3)).toBe(0);
    expect(computeSetVolume(20, null, 3)).toBe(0);
    expect(computeSetVolume(20, 10, null)).toBe(0);
    expect(computeSetVolume(0, 10, 3)).toBe(0);
  });
});

describe('computeRowVolume', () => {
  it('uses parsed reps (range → upper bound)', () => {
    expect(computeRowVolume(row({ repsText: '10-12' }))).toBe(20 * 12 * 3);
  });

  it('returns 0 for time-based reps', () => {
    expect(computeRowVolume(row({ repsText: '60秒' }))).toBe(0);
  });
});

describe('sumVolumeForPeriod', () => {
  it('sums only rows inside the date window', () => {
    const rows = [
      row({ completedDate: '2026-07-28', weightKg: 10, sets: 2, repsText: '10' }),
      row({ completedDate: '2026-07-30', weightKg: 20, sets: 3, repsText: '10' }),
      row({ completedDate: '2026-08-02', weightKg: 30, sets: 1, repsText: '10' }),
    ];
    expect(sumVolumeForPeriod(rows, '2026-07-29', '2026-08-01')).toBe(600);
  });
});

describe('dailyVolumeSeries', () => {
  it('zero-fills consecutive days', () => {
    const rows = [row({ completedDate: '2026-07-30', weightKg: 20, sets: 3, repsText: '10' })];
    const series = dailyVolumeSeries(rows, '2026-07-29', '2026-07-31');
    expect(series).toEqual([
      { date: '2026-07-29', volume: 0 },
      { date: '2026-07-30', volume: 600 },
      { date: '2026-07-31', volume: 0 },
    ]);
  });
});

describe('weeklyVolumeSeries', () => {
  it('buckets by Monday and zero-fills weeks', () => {
    // 2026-07-30 (Thursday) belongs to week starting 2026-07-27.
    const rows = [row({ completedDate: '2026-07-30', weightKg: 20, sets: 3, repsText: '10' })];
    const series = weeklyVolumeSeries(rows, '2026-07-31', 3);
    expect(series).toHaveLength(3);
    expect(series[2]).toMatchObject({ weekStart: '2026-07-27', volume: 600 });
    expect(series[0]).toMatchObject({ weekStart: '2026-07-13', volume: 0 });
    expect(series[1]).toMatchObject({ weekStart: '2026-07-20', volume: 0 });
  });
});
