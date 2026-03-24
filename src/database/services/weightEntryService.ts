import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { WeightEntry } from '../../shared/types/database';


export class WeightEntryService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(data: Omit<WeightEntry, 'id' | 'created_at' | 'updated_at'>): Promise<WeightEntry> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO weight_entry (id, user_id, measured_at, weight_kg, source_type, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.user_id, data.measured_at, data.weight_kg, data.source_type, data.note, now, now]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getLatest(userId: string): Promise<WeightEntry | null> {
    const result = await this.db.getFirstAsync<WeightEntry>(
      'SELECT * FROM weight_entry WHERE user_id = ? ORDER BY measured_at DESC LIMIT 1',
      [userId]
    );
    return result;
  }

  async getHistory(userId: string, limit: number = 30): Promise<WeightEntry[]> {
    const result = await this.db.getAllAsync<WeightEntry>(
      'SELECT * FROM weight_entry WHERE user_id = ? ORDER BY measured_at DESC LIMIT ?',
      [userId, limit]
    );
    return result;
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM weight_entry WHERE id = ?', [id]);
  }
}
