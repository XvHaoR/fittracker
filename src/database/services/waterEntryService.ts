import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { WaterEntry } from '../../shared/types/database';


export class WaterEntryService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(data: Omit<WaterEntry, 'id' | 'created_at' | 'updated_at'>): Promise<WaterEntry> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO water_entry (id, user_id, logged_at, amount_ml, source_type, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.user_id, data.logged_at, data.amount_ml, data.source_type, data.note, now, now]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getByDate(userId: string, date: string): Promise<WaterEntry[]> {
    const startOfDay = `${date}T00:00:00.000Z`;
    const endOfDay = `${date}T23:59:59.999Z`;

    const result = await this.db.getAllAsync<WaterEntry>(
      'SELECT * FROM water_entry WHERE user_id = ? AND logged_at >= ? AND logged_at <= ? ORDER BY logged_at DESC',
      [userId, startOfDay, endOfDay]
    );
    return result;
  }

  async getTotalByDate(userId: string, date: string): Promise<number> {
    const startOfDay = `${date}T00:00:00.000Z`;
    const endOfDay = `${date}T23:59:59.999Z`;

    const result = await this.db.getFirstAsync<{ total: number }>(
      'SELECT COALESCE(SUM(amount_ml), 0) as total FROM water_entry WHERE user_id = ? AND logged_at >= ? AND logged_at <= ?',
      [userId, startOfDay, endOfDay]
    );
    return result?.total || 0;
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM water_entry WHERE id = ?', [id]);
  }
}
