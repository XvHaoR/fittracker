import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { RunSession, RunRoutePoint } from '../../shared/types/database';

export class RunSessionService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(data: Omit<RunSession, 'id' | 'created_at' | 'updated_at'>): Promise<RunSession> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO run_session (id, user_id, linked_plan_day_id, started_at, ended_at, session_status,
        elapsed_time_sec, moving_time_sec, distance_km, avg_pace_sec_per_km, avg_speed_kmh,
        calories_kcal, step_count, route_point_count, gps_quality_note, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.linked_plan_day_id,
        data.started_at,
        data.ended_at,
        data.session_status,
        data.elapsed_time_sec,
        data.moving_time_sec,
        data.distance_km,
        data.avg_pace_sec_per_km,
        data.avg_speed_kmh,
        data.calories_kcal,
        data.step_count,
        data.route_point_count,
        data.gps_quality_note,
        data.note,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getById(id: string): Promise<RunSession | null> {
    const result = await this.db.getFirstAsync<RunSession>(
      'SELECT * FROM run_session WHERE id = ?',
      [id]
    );
    return result;
  }

  async getActive(userId: string): Promise<RunSession | null> {
    const result = await this.db.getFirstAsync<RunSession>(
      'SELECT * FROM run_session WHERE user_id = ? AND session_status = ? ORDER BY started_at DESC LIMIT 1',
      [userId, 'active']
    );
    return result;
  }

  async getHistory(userId: string, limit: number = 20): Promise<RunSession[]> {
    const result = await this.db.getAllAsync<RunSession>(
      'SELECT * FROM run_session WHERE user_id = ? AND session_status IN (?, ?) ORDER BY started_at DESC LIMIT ?',
      [userId, 'completed', 'discarded', limit]
    );
    return result;
  }

  async update(id: string, data: Partial<Omit<RunSession, 'id' | 'created_at'>>): Promise<void> {
    const now = new Date().toISOString();
    const fields = Object.keys(data)
      .map(key => `${key} = ?`)
      .join(', ');
    const values = Object.values(data);

    await this.db.runAsync(`UPDATE run_session SET ${fields}, updated_at = ? WHERE id = ?`, [
      ...values,
      now,
      id,
    ]);
  }

  async finish(id: string, data: Partial<RunSession>): Promise<void> {
    const now = new Date().toISOString();
    await this.update(id, {
      ...data,
      session_status: 'completed',
      ended_at: now,
    });
  }

  /** Mark active runs older than thresholdMs as interrupted (crash/force-kill recovery). */
  async interruptStaleActiveRuns(
    userId: string,
    thresholdMs: number = 6 * 60 * 60 * 1000
  ): Promise<number> {
    const cutoff = new Date(Date.now() - thresholdMs).toISOString();
    const result = await this.db.runAsync(
      `UPDATE run_session SET session_status = 'interrupted', updated_at = ?
       WHERE user_id = ? AND session_status = 'active' AND started_at < ?`,
      [new Date().toISOString(), userId, cutoff]
    );
    return result.changes ?? 0;
  }

  async addRoutePoint(
    data: Omit<RunRoutePoint, 'id' | 'created_at' | 'updated_at'>
  ): Promise<RunRoutePoint> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO run_route_point (id, run_session_id, point_index, recorded_at, latitude, longitude,
        altitude_m, accuracy_m, speed_mps, heading_deg, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.run_session_id,
        data.point_index,
        data.recorded_at,
        data.latitude,
        data.longitude,
        data.altitude_m,
        data.accuracy_m,
        data.speed_mps,
        data.heading_deg,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getRoutePoints(runSessionId: string): Promise<RunRoutePoint[]> {
    const result = await this.db.getAllAsync<RunRoutePoint>(
      'SELECT * FROM run_route_point WHERE run_session_id = ? ORDER BY point_index ASC',
      [runSessionId]
    );
    return result;
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM run_route_point WHERE run_session_id = ?', [id]);
    await this.db.runAsync('DELETE FROM run_session WHERE id = ?', [id]);
  }
}
