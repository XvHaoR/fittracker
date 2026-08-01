import { PerformanceRow } from './types';
import { parseReps } from './reps';
import { shiftDateStr, startOfWeekDateStr } from '../utils';

export function computeSetVolume(
  weightKg: number | null,
  reps: number | null,
  sets: number | null
): number {
  if (!weightKg || weightKg <= 0) return 0;
  if (!reps || reps <= 0) return 0;
  if (!sets || sets <= 0) return 0;
  return weightKg * reps * sets;
}

/** Approximate total volume (kg) for one logged exercise row. */
export function computeRowVolume(row: PerformanceRow): number {
  return computeSetVolume(row.weightKg, parseReps(row.repsText), row.sets);
}

export function sumVolumeForPeriod(
  rows: PerformanceRow[],
  fromDate: string,
  toDate: string
): number {
  return rows
    .filter(r => r.completedDate >= fromDate && r.completedDate <= toDate)
    .reduce((sum, r) => sum + computeRowVolume(r), 0);
}

/** Zero-filled daily volume buckets for every consecutive day in [fromDate, toDate]. */
export function dailyVolumeSeries(
  rows: PerformanceRow[],
  fromDate: string,
  toDate: string
): { date: string; volume: number }[] {
  const buckets = new Map<string, number>();
  for (const row of rows) {
    if (row.completedDate < fromDate || row.completedDate > toDate) continue;
    buckets.set(row.completedDate, (buckets.get(row.completedDate) || 0) + computeRowVolume(row));
  }
  const result: { date: string; volume: number }[] = [];
  let cursor = fromDate;
  while (cursor <= toDate) {
    result.push({ date: cursor, volume: buckets.get(cursor) || 0 });
    cursor = shiftDateStr(cursor, 1);
  }
  return result;
}

export interface WeeklyVolumePoint {
  weekStart: string;
  label: string;
  volume: number;
}

/** Weekly volume for the last `lastWeeks` weeks, bucketed by Monday, anchored at `anchorDate`. */
export function weeklyVolumeSeries(
  rows: PerformanceRow[],
  anchorDate: string,
  lastWeeks = 8
): WeeklyVolumePoint[] {
  const buckets = new Map<string, number>();
  for (const row of rows) {
    const weekStart = startOfWeekDateStr(row.completedDate);
    buckets.set(weekStart, (buckets.get(weekStart) || 0) + computeRowVolume(row));
  }
  const currentWeek = startOfWeekDateStr(anchorDate);
  const result: WeeklyVolumePoint[] = [];
  for (let i = lastWeeks - 1; i >= 0; i--) {
    const weekStart = shiftDateStr(currentWeek, -i * 7);
    result.push({ weekStart, label: weekLabel(weekStart), volume: buckets.get(weekStart) || 0 });
  }
  return result;
}

function weekLabel(weekStart: string): string {
  const [, m, d] = weekStart.split('-').map(Number);
  return `${m}/${d}`;
}
