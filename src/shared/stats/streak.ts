import { shiftDateStr } from '../utils';

/**
 * Count consecutive active days ending at `today` (or yesterday if today has no
 * activity yet, so a pending session today doesn't break the streak).
 */
export function computeStreak(activeDates: string[], today: string): number {
  const active = new Set(activeDates);
  let cursor = active.has(today) ? today : shiftDateStr(today, -1);
  let streak = 0;
  while (active.has(cursor)) {
    streak++;
    cursor = shiftDateStr(cursor, -1);
  }
  return streak;
}
