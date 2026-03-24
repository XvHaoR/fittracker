import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';


export class AppSettingService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async get(key: string): Promise<string | null> {
    const result = await this.db.getFirstAsync<{ value_text: string | null }>(
      'SELECT value_text FROM app_setting WHERE key = ?',
      [key]
    );
    return result?.value_text ?? null;
  }

  async set(key: string, value: string | null): Promise<void> {
    const now = new Date().toISOString();
    const existing = await this.db.getFirstAsync<{ id: string }>(
      'SELECT id FROM app_setting WHERE key = ?',
      [key]
    );

    if (existing) {
      await this.db.runAsync(
        'UPDATE app_setting SET value_text = ?, updated_at = ? WHERE key = ?',
        [value, now, key]
      );
    } else {
      const id = generateId();
      await this.db.runAsync(
        'INSERT INTO app_setting (id, key, value_text, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        [id, key, value, now, now]
      );
    }
  }

  async getAll(): Promise<Record<string, string | null>> {
    const rows = await this.db.getAllAsync<{ key: string; value_text: string | null }>(
      'SELECT key, value_text FROM app_setting'
    );
    const result: Record<string, string | null> = {};
    for (const row of rows) {
      result[row.key] = row.value_text;
    }
    return result;
  }

  async delete(key: string): Promise<void> {
    await this.db.runAsync('DELETE FROM app_setting WHERE key = ?', [key]);
  }
}
