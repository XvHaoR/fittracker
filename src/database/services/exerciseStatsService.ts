import * as SQLite from 'expo-sqlite';
import { PerformanceRow } from '../../shared/stats/types';
import { formatLocalDate, getLocalDayRangeUTC } from '../../shared/utils';

export interface PerformanceFilter {
  fromUtcIso?: string;
  toUtcIso?: string;
}

/**
 * Feeds the stats engine. Only fetches raw rows (join + date filter); all
 * e1RM / volume / PR / streak math lives in src/shared/stats (pure, unit-tested).
 */
export class ExerciseStatsService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async getAllPerformances(
    userId: string,
    opts: PerformanceFilter = {}
  ): Promise<PerformanceRow[]> {
    const conditions: string[] = ['wc.user_id = ?', "wc.completion_type != 'skipped'"];
    const params: string[] = [userId];
    if (opts.fromUtcIso) {
      conditions.push('wc.completed_date >= ?');
      params.push(opts.fromUtcIso);
    }
    if (opts.toUtcIso) {
      conditions.push('wc.completed_date <= ?');
      params.push(opts.toUtcIso);
    }

    const rows = await this.db.getAllAsync<Record<string, unknown>>(
      `SELECT ep.id, ep.workout_completion_id, ep.name, ep.category, ep.sets, ep.reps_text,
              ep.weight_value, wc.completed_date
       FROM exercise_performed ep
       JOIN workout_completion wc ON wc.id = ep.workout_completion_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY wc.completed_date ASC`,
      params
    );

    return rows.map(row => ({
      id: String(row.id),
      workoutCompletionId: String(row.workout_completion_id),
      name: String(row.name),
      category: row.category == null ? null : String(row.category),
      sets: row.sets == null ? null : Number(row.sets),
      repsText: row.reps_text == null ? null : String(row.reps_text),
      weightKg: row.weight_value == null ? null : Number(row.weight_value),
      completedDate: formatLocalDate(new Date(String(row.completed_date))),
    }));
  }

  /** All performances within a local calendar date window. */
  async getPerformancesForDateRange(
    userId: string,
    fromDate: string,
    toDate: string
  ): Promise<PerformanceRow[]> {
    const from = getLocalDayRangeUTC(fromDate);
    const to = getLocalDayRangeUTC(toDate);
    return this.getAllPerformances(userId, { fromUtcIso: from.start, toUtcIso: to.end });
  }

  /** Local calendar dates with any logged workout or completed run (for streaks). */
  async getActiveDates(userId: string): Promise<string[]> {
    const rows = await this.db.getAllAsync<{ completed_date: string }>(
      `SELECT completed_date FROM workout_completion WHERE user_id = ? AND completion_type != 'skipped'
       UNION ALL
       SELECT started_at FROM run_session WHERE user_id = ? AND session_status = 'completed'`,
      [userId, userId]
    );
    const dates = new Set<string>();
    for (const row of rows) {
      dates.add(formatLocalDate(new Date(row.completed_date)));
    }
    return [...dates];
  }
}
