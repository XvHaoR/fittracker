import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { WeeklySummary } from '../../shared/types/database';

export class WeeklySummaryService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(
    data: Omit<WeeklySummary, 'id' | 'created_at' | 'updated_at'>
  ): Promise<WeeklySummary> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO weekly_summary (id, user_id, week_start_date, week_end_date, source_window_start,
        source_window_end, summary_schema_version, model_name, workout_completion_ratio, run_completion_ratio,
        calorie_alignment_ratio, water_alignment_ratio, weight_change_kg, run_distance_change_km,
        issues_json, useful_for_future_planning_json, raw_summary_text, structured_summary_json,
        created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.week_start_date,
        data.week_end_date,
        data.source_window_start,
        data.source_window_end,
        data.summary_schema_version,
        data.model_name,
        data.workout_completion_ratio,
        data.run_completion_ratio,
        data.calorie_alignment_ratio,
        data.water_alignment_ratio,
        data.weight_change_kg,
        data.run_distance_change_km,
        data.issues_json,
        data.useful_for_future_planning_json,
        data.raw_summary_text,
        data.structured_summary_json,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getLatest(userId: string): Promise<WeeklySummary | null> {
    const result = await this.db.getFirstAsync<WeeklySummary>(
      'SELECT * FROM weekly_summary WHERE user_id = ? ORDER BY week_start_date DESC LIMIT 1',
      [userId]
    );
    return result;
  }

  async getAll(userId: string, limit: number = 12): Promise<WeeklySummary[]> {
    const result = await this.db.getAllAsync<WeeklySummary>(
      'SELECT * FROM weekly_summary WHERE user_id = ? ORDER BY week_start_date DESC LIMIT ?',
      [userId, limit]
    );
    return result;
  }

  async getByWeek(userId: string, weekStartDate: string): Promise<WeeklySummary | null> {
    const result = await this.db.getFirstAsync<WeeklySummary>(
      'SELECT * FROM weekly_summary WHERE user_id = ? AND week_start_date = ? LIMIT 1',
      [userId, weekStartDate]
    );
    return result;
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM weekly_summary WHERE id = ?', [id]);
  }
}
