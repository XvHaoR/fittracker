import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { GoalProfile } from '../../shared/types/database';

export class GoalProfileService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(data: Omit<GoalProfile, 'id' | 'created_at' | 'updated_at'>): Promise<GoalProfile> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO goal_profile (id, user_id, goal_type, target_weight_kg, weekly_weight_change_target,
        target_date, target_calorie_strategy, target_protein_g, target_water_ml, notes, is_active,
        created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.goal_type,
        data.target_weight_kg,
        data.weekly_weight_change_target,
        data.target_date,
        data.target_calorie_strategy,
        data.target_protein_g,
        data.target_water_ml,
        data.notes,
        data.is_active,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getActive(userId: string): Promise<GoalProfile | null> {
    const result = await this.db.getFirstAsync<GoalProfile>(
      'SELECT * FROM goal_profile WHERE user_id = ? AND is_active = 1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );
    return result;
  }

  async getAll(userId: string): Promise<GoalProfile[]> {
    const result = await this.db.getAllAsync<GoalProfile>(
      'SELECT * FROM goal_profile WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );
    return result;
  }

  async update(id: string, data: Partial<Omit<GoalProfile, 'id' | 'created_at'>>): Promise<void> {
    const now = new Date().toISOString();
    const fields = Object.keys(data)
      .map(key => `${key} = ?`)
      .join(', ');
    const values = Object.values(data);

    await this.db.runAsync(`UPDATE goal_profile SET ${fields}, updated_at = ? WHERE id = ?`, [
      ...values,
      now,
      id,
    ]);
  }

  async deactivate(id: string): Promise<void> {
    await this.update(id, { is_active: 0 });
  }
}
