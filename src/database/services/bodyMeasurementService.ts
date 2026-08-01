import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { BodyMeasurementEntry } from '../../shared/types/database';

export class BodyMeasurementService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(
    data: Omit<BodyMeasurementEntry, 'id' | 'created_at' | 'updated_at'>
  ): Promise<BodyMeasurementEntry> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO body_measurement_entry (id, user_id, measured_at, waist_cm, chest_cm, hip_cm, arm_cm, thigh_cm,
        calf_cm, neck_cm, body_fat_pct, source_type, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.measured_at,
        data.waist_cm,
        data.chest_cm,
        data.hip_cm,
        data.arm_cm,
        data.thigh_cm,
        data.calf_cm,
        data.neck_cm,
        data.body_fat_pct,
        data.source_type,
        data.note,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getLatest(userId: string): Promise<BodyMeasurementEntry | null> {
    const result = await this.db.getFirstAsync<BodyMeasurementEntry>(
      'SELECT * FROM body_measurement_entry WHERE user_id = ? ORDER BY measured_at DESC LIMIT 1',
      [userId]
    );
    return result;
  }

  async getHistory(userId: string, limit: number = 30): Promise<BodyMeasurementEntry[]> {
    const result = await this.db.getAllAsync<BodyMeasurementEntry>(
      'SELECT * FROM body_measurement_entry WHERE user_id = ? ORDER BY measured_at DESC LIMIT ?',
      [userId, limit]
    );
    return result;
  }

  async update(
    id: string,
    data: Partial<Omit<BodyMeasurementEntry, 'id' | 'created_at'>>
  ): Promise<void> {
    const now = new Date().toISOString();
    const fields = Object.keys(data)
      .map(key => `${key} = ?`)
      .join(', ');
    const values = Object.values(data);

    await this.db.runAsync(
      `UPDATE body_measurement_entry SET ${fields}, updated_at = ? WHERE id = ?`,
      [...values, now, id]
    );
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM body_measurement_entry WHERE id = ?', [id]);
  }
}
