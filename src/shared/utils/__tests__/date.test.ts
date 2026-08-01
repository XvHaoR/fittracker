import {
  endOfWeekDateStr,
  eachDateBetween,
  formatLocalDate,
  getLocalDayRangeUTC,
  getToday,
  shiftDateStr,
  startOfWeekDateStr,
} from '../index';

// Pin the timezone for deterministic local-date behavior in this suite.
process.env.TZ = 'Asia/Shanghai';

describe('getToday / formatLocalDate', () => {
  it('returns a YYYY-MM-DD string', () => {
    expect(getToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('matches formatLocalDate(new Date())', () => {
    expect(getToday()).toBe(formatLocalDate(new Date()));
  });

  it('pads month and day to two digits', () => {
    expect(formatLocalDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('getLocalDayRangeUTC', () => {
  it('converts a local day to UTC bounds (Asia/Shanghai, UTC+8)', () => {
    const range = getLocalDayRangeUTC('2026-07-31');
    expect(range.start).toBe('2026-07-30T16:00:00.000Z');
    expect(range.end).toBe('2026-07-31T15:59:59.999Z');
  });
});

describe('shiftDateStr', () => {
  it('crosses year boundary backwards', () => {
    expect(shiftDateStr('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('handles leap years', () => {
    expect(shiftDateStr('2024-02-28', 1)).toBe('2024-02-29');
    expect(shiftDateStr('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('is timezone independent', () => {
    expect(shiftDateStr('2026-03-31', -1)).toBe('2026-03-30');
    expect(shiftDateStr('2026-07-31', 7)).toBe('2026-08-07');
  });
});

describe('startOfWeekDateStr / endOfWeekDateStr', () => {
  it('returns the Monday of the week (2026-07-31 is a Saturday)', () => {
    expect(startOfWeekDateStr('2026-07-31')).toBe('2026-07-27');
    expect(endOfWeekDateStr('2026-07-31')).toBe('2026-08-02');
  });

  it('maps Sunday to the same week Monday', () => {
    expect(startOfWeekDateStr('2026-08-02')).toBe('2026-07-27');
  });

  it('handles Monday itself', () => {
    expect(startOfWeekDateStr('2026-07-27')).toBe('2026-07-27');
  });
});

describe('eachDateBetween', () => {
  it('returns an inclusive list', () => {
    expect(eachDateBetween('2026-07-29', '2026-08-02')).toEqual([
      '2026-07-29',
      '2026-07-30',
      '2026-07-31',
      '2026-08-01',
      '2026-08-02',
    ]);
  });

  it('returns a single element when from === to', () => {
    expect(eachDateBetween('2026-07-31', '2026-07-31')).toEqual(['2026-07-31']);
  });
});
