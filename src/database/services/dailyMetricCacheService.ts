import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';

interface DailyMetricCacheRow {
  id: string;
  metric_date: string;
  total_water_ml: number | null;
  total_calories_kcal: number | null;
  workouts_completed_count: number | null;
  run_distance_km: number | null;
  latest_weight_kg: number | null;
  created_at: string;
  updated_at: string;
}

export class DailyMetricCacheService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async get(date: string): Promise<DailyMetricCacheRow | null> {
    const result = await this.db.getFirstAsync<DailyMetricCacheRow>(
      'SELECT * FROM daily_metric_cache WHERE metric_date = ?',
      [date]
    );
    return result;
  }

  async upsert(
    date: string,
    data: {
      total_water_ml?: number;
      total_calories_kcal?: number;
      workouts_completed_count?: number;
      run_distance_km?: number;
      latest_weight_kg?: number;
    }
  ): Promise<void> {
    const now = new Date().toISOString();
    const existing = await this.get(date);

    if (existing) {
      const fields = Object.keys(data)
        .map(key => `${key} = ?`)
        .join(', ');
      const values = Object.values(data);
      await this.db.runAsync(
        `UPDATE daily_metric_cache SET ${fields}, updated_at = ? WHERE metric_date = ?`,
        [...values, now, date]
      );
    } else {
      const id = generateId();
      await this.db.runAsync(
        `INSERT INTO daily_metric_cache (id, metric_date, total_water_ml, total_calories_kcal,
          workouts_completed_count, run_distance_km, latest_weight_kg, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          date,
          data.total_water_ml || null,
          data.total_calories_kcal || null,
          data.workouts_completed_count || null,
          data.run_distance_km || null,
          data.latest_weight_kg || null,
          now,
          now,
        ]
      );
    }
  }

  async getRange(startDate: string, endDate: string): Promise<DailyMetricCacheRow[]> {
    const result = await this.db.getAllAsync<DailyMetricCacheRow>(
      'SELECT * FROM daily_metric_cache WHERE metric_date >= ? AND metric_date <= ? ORDER BY metric_date ASC',
      [startDate, endDate]
    );
    return result;
  }

  async delete(date: string): Promise<void> {
    await this.db.runAsync('DELETE FROM daily_metric_cache WHERE metric_date = ?', [date]);
  }
}
