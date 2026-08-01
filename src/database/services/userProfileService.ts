import * as SQLite from 'expo-sqlite';
import { UserProfile } from '../../shared/types/database';

function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export class UserProfileService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async ensurePrimaryProfile(): Promise<UserProfile> {
    const existing = await this.getFirst();
    if (existing) {
      return existing;
    }

    return this.create({
      nickname: null,
      sex: null,
      birth_year: null,
      height_cm: null,
      training_level: 'beginner',
      preferred_training_types: null,
      equipment_access: null,
      injury_notes: null,
      schedule_constraints: null,
      units_weight: 'kg',
      units_height: 'cm',
      units_distance: 'km',
    });
  }

  async create(data: Omit<UserProfile, 'id' | 'created_at' | 'updated_at'>): Promise<UserProfile> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO user_profile (id, nickname, sex, birth_year, height_cm, training_level,
        preferred_training_types, equipment_access, injury_notes, schedule_constraints,
        units_weight, units_height, units_distance, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.nickname,
        data.sex,
        data.birth_year,
        data.height_cm,
        data.training_level,
        data.preferred_training_types,
        data.equipment_access,
        data.injury_notes,
        data.schedule_constraints,
        data.units_weight,
        data.units_height,
        data.units_distance,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getFirst(): Promise<UserProfile | null> {
    const result = await this.db.getFirstAsync<UserProfile>(
      'SELECT * FROM user_profile ORDER BY created_at DESC LIMIT 1'
    );
    return result;
  }

  async update(id: string, data: Partial<Omit<UserProfile, 'id' | 'created_at'>>): Promise<void> {
    if (Object.keys(data).length === 0) {
      return;
    }

    const now = new Date().toISOString();
    const fields = Object.keys(data)
      .map(key => `${key} = ?`)
      .join(', ');
    const values = Object.values(data);

    await this.db.runAsync(`UPDATE user_profile SET ${fields}, updated_at = ? WHERE id = ?`, [
      ...values,
      now,
      id,
    ]);
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM user_profile WHERE id = ?', [id]);
  }
}
