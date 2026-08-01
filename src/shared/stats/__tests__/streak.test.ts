import { computeStreak } from '../streak';

describe('computeStreak', () => {
  it('counts consecutive active days', () => {
    const dates = ['2026-07-29', '2026-07-30', '2026-07-31'];
    expect(computeStreak(dates, '2026-07-31')).toBe(3);
  });

  it('breaks on a gap', () => {
    const dates = ['2026-07-29', '2026-07-31'];
    expect(computeStreak(dates, '2026-07-31')).toBe(1);
  });

  it('returns 0 with no activity', () => {
    expect(computeStreak([], '2026-07-31')).toBe(0);
  });

  it('starts from yesterday when today has no activity yet', () => {
    const dates = ['2026-07-29', '2026-07-30'];
    expect(computeStreak(dates, '2026-07-31')).toBe(2);
  });

  it('crosses month boundaries', () => {
    const dates = ['2026-07-31', '2026-08-01', '2026-08-02'];
    expect(computeStreak(dates, '2026-08-02')).toBe(3);
  });
});
