import { PerformanceRow } from '../types';
import { buildLastSessionMap, formatPrefillLabel, toPrefill } from '../prefill';

function row(partial: Partial<PerformanceRow>): PerformanceRow {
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

describe('buildLastSessionMap', () => {
  it('keeps the last (most recent) row per exercise name', () => {
    const rows = [
      row({ name: '卧推', completedDate: '2026-07-01', weightKg: 20 }),
      row({ name: '卧推', completedDate: '2026-07-08', weightKg: 22.5 }),
      row({ name: '深蹲', completedDate: '2026-07-05', weightKg: 60 }),
    ];
    const map = buildLastSessionMap(rows);
    expect(map.size).toBe(2);
    expect(map.get('卧推')?.weightKg).toBe(22.5);
    expect(map.get('深蹲')?.weightKg).toBe(60);
  });

  it('ignores rows with empty names', () => {
    const map = buildLastSessionMap([row({ name: '' }), row({ name: '   ' })]);
    expect(map.size).toBe(0);
  });
});

describe('toPrefill', () => {
  it('parses a reps range to its upper bound', () => {
    expect(toPrefill(row({ repsText: '10-12' })).reps).toBe(12);
  });

  it('returns null reps for time-based text', () => {
    expect(toPrefill(row({ repsText: '60秒' })).reps).toBeNull();
  });

  it('passes through sets and weight', () => {
    expect(toPrefill(row({ sets: 4, weightKg: 22.5 }))).toEqual({
      sets: 4,
      reps: 10,
      weightKg: 22.5,
    });
  });
});

describe('formatPrefillLabel', () => {
  it('formats "上次 20kg × 12"', () => {
    expect(formatPrefillLabel({ sets: 3, reps: 12, weightKg: 20 })).toBe('上次 20kg × 12');
  });

  it('formats decimal weight', () => {
    expect(formatPrefillLabel({ sets: 3, reps: 12, weightKg: 22.5 })).toBe('上次 22.5kg × 12');
  });

  it('handles weight-only and reps-only', () => {
    expect(formatPrefillLabel({ sets: 3, reps: null, weightKg: 20 })).toBe('上次 20kg');
    expect(formatPrefillLabel({ sets: 3, reps: 12, weightKg: null })).toBe('上次 12');
  });

  it('returns null when nothing usable is present', () => {
    expect(formatPrefillLabel({ sets: null, reps: null, weightKg: null })).toBeNull();
    expect(formatPrefillLabel({ sets: 3, reps: 0, weightKg: 0 })).toBeNull();
  });
});
