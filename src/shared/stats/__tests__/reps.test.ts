import { parseReps } from '../reps';

describe('parseReps', () => {
  it('parses a range to its upper bound', () => {
    expect(parseReps('10-12')).toBe(12);
    expect(parseReps('8-12')).toBe(12);
    expect(parseReps('8~12')).toBe(12);
  });

  it('parses slash and comma forms', () => {
    expect(parseReps('10/10')).toBe(10);
    expect(parseReps('12/12')).toBe(12);
    expect(parseReps('10,8')).toBe(8);
  });

  it('parses plain numbers', () => {
    expect(parseReps('10')).toBe(10);
    expect(parseReps('  15 ')).toBe(15);
  });

  it('parses 组x style', () => {
    expect(parseReps('3组x12')).toBe(12);
  });

  it('rejects time-based values', () => {
    expect(parseReps('60秒')).toBeNull();
    expect(parseReps('40-60秒')).toBeNull();
    expect(parseReps('3分钟')).toBeNull();
  });

  it('rejects empty and null input', () => {
    expect(parseReps('')).toBeNull();
    expect(parseReps('   ')).toBeNull();
    expect(parseReps(null)).toBeNull();
  });

  it('rejects non-numeric strings', () => {
    expect(parseReps('休息')).toBeNull();
  });
});
