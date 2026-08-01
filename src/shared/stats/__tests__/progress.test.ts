import { CompletionInput, computeCompletionRatio, estimateDurationFromItems } from '../progress';

function item(partial: Partial<CompletionInput> = {}): CompletionInput {
  return {
    plannedSets: 3,
    plannedReps: '10-12',
    completedSets: 0,
    completedReps: 0,
    weightValue: 0,
    note: '',
    ...partial,
  };
}

describe('computeCompletionRatio', () => {
  it('always returns 1 for rest / recovery / run days', () => {
    for (const focus of ['rest', 'recovery', 'run'] as const) {
      expect(computeCompletionRatio([], focus)).toBe(1);
      expect(computeCompletionRatio([item({ completedSets: 0 })], focus)).toBe(1);
    }
  });

  it('returns 0 with no items on a strength day', () => {
    expect(computeCompletionRatio([], 'upper_body')).toBe(0);
  });

  it('full completion → 1', () => {
    const items = [
      item({ plannedSets: 4, completedSets: 4 }),
      item({ plannedSets: 3, completedSets: 3 }),
    ];
    expect(computeCompletionRatio(items, 'full_body')).toBe(1);
  });

  it('partial completion → fraction of planned sets', () => {
    const items = [
      item({ plannedSets: 4, completedSets: 2 }),
      item({ plannedSets: 4, completedSets: 4 }),
    ];
    expect(computeCompletionRatio(items, 'upper_body')).toBe(6 / 8);
  });

  it('a bare partial entry (reps / weight / note only) counts as 1 set', () => {
    expect(
      computeCompletionRatio([item({ plannedSets: 4, completedReps: 10 })], 'upper_body')
    ).toBeCloseTo(1 / 4);
    expect(
      computeCompletionRatio([item({ plannedSets: 4, weightValue: 20 })], 'upper_body')
    ).toBeCloseTo(1 / 4);
    expect(
      computeCompletionRatio([item({ plannedSets: 4, note: ' 打卡 ' })], 'upper_body')
    ).toBeCloseTo(1 / 4);
  });

  it('an empty item contributes nothing', () => {
    expect(computeCompletionRatio([item()], 'upper_body')).toBe(0);
  });

  it('never exceeds 1 even with over-completion', () => {
    expect(computeCompletionRatio([item({ plannedSets: 3, completedSets: 5 })], 'upper_body')).toBe(
      1
    );
  });

  it('falls back to 1 planned set when plannedSets is null', () => {
    expect(
      computeCompletionRatio([item({ plannedSets: null, completedSets: 1 })], 'upper_body')
    ).toBe(1);
  });

  it('is safe with degenerate inputs (no NaN / Infinity)', () => {
    const ratio = computeCompletionRatio(
      [item({ plannedSets: 0, completedSets: 0 })],
      'lower_body'
    );
    expect(Number.isFinite(ratio)).toBe(true);
    expect(ratio).toBeGreaterThanOrEqual(0);
    expect(ratio).toBeLessThanOrEqual(1);
  });
});

describe('estimateDurationFromItems', () => {
  it('returns fixed durations for run / recovery / rest', () => {
    expect(estimateDurationFromItems([], 'run')).toBe(35);
    expect(estimateDurationFromItems([], 'recovery')).toBe(20);
    expect(estimateDurationFromItems([], 'rest')).toBe(20);
  });

  it('defaults to 30 minutes for an empty strength day', () => {
    expect(estimateDurationFromItems([], 'upper_body')).toBe(30);
  });

  it('scales with item count with a 30-minute floor', () => {
    expect(estimateDurationFromItems([item(), item()], 'full_body')).toBe(30);
    expect(estimateDurationFromItems([item(), item(), item(), item()], 'full_body')).toBe(40);
  });
});
