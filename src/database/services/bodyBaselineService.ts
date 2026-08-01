import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { BodyBaseline } from '../../shared/types/database';

export class BodyBaselineService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(
    data: Omit<BodyBaseline, 'id' | 'created_at' | 'updated_at'>
  ): Promise<BodyBaseline> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO body_baseline (id, user_id, weight_kg, waist_cm, chest_cm, hip_cm, arm_cm, thigh_cm,
        body_fat_pct, resting_heart_rate, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.weight_kg,
        data.waist_cm,
        data.chest_cm,
        data.hip_cm,
        data.arm_cm,
        data.thigh_cm,
        data.body_fat_pct,
        data.resting_heart_rate,
        data.notes,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getLatest(userId: string): Promise<BodyBaseline | null> {
    const result = await this.db.getFirstAsync<BodyBaseline>(
      'SELECT * FROM body_baseline WHERE user_id = ? ORDER BY created_at DESC LIMIT 1',
      [userId]
    );
    return result;
  }

  async update(id: string, data: Partial<Omit<BodyBaseline, 'id' | 'created_at'>>): Promise<void> {
    const now = new Date().toISOString();
    const fields = Object.keys(data)
      .map(key => `${key} = ?`)
      .join(', ');
    const values = Object.values(data);

    await this.db.runAsync(`UPDATE body_baseline SET ${fields}, updated_at = ? WHERE id = ?`, [
      ...values,
      now,
      id,
    ]);
  }
}
