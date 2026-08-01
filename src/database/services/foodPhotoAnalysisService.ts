import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { FoodPhotoAnalysis } from '../../shared/types/database';

export class FoodPhotoAnalysisService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(
    data: Omit<FoodPhotoAnalysis, 'id' | 'created_at' | 'updated_at'>
  ): Promise<FoodPhotoAnalysis> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO food_photo_analysis (id, user_id, analyzed_at, photo_uri, model_name, analysis_status,
        raw_response_text, parsed_result_json, confidence, uncertainties_json, linked_food_entry_id,
        created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.analyzed_at,
        data.photo_uri,
        data.model_name,
        data.analysis_status,
        data.raw_response_text,
        data.parsed_result_json,
        data.confidence,
        data.uncertainties_json,
        data.linked_food_entry_id,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getById(id: string): Promise<FoodPhotoAnalysis | null> {
    const result = await this.db.getFirstAsync<FoodPhotoAnalysis>(
      'SELECT * FROM food_photo_analysis WHERE id = ?',
      [id]
    );
    return result;
  }

  async getPending(userId: string): Promise<FoodPhotoAnalysis[]> {
    const result = await this.db.getAllAsync<FoodPhotoAnalysis>(
      `SELECT * FROM food_photo_analysis WHERE user_id = ? AND analysis_status IN ('pending', 'parsed')
       ORDER BY analyzed_at DESC`,
      [userId]
    );
    return result;
  }

  async getByDate(userId: string, date: string): Promise<FoodPhotoAnalysis[]> {
    const startOfDay = `${date}T00:00:00.000Z`;
    const endOfDay = `${date}T23:59:59.999Z`;

    const result = await this.db.getAllAsync<FoodPhotoAnalysis>(
      `SELECT * FROM food_photo_analysis WHERE user_id = ? AND analyzed_at >= ? AND analyzed_at <= ?
       ORDER BY analyzed_at DESC`,
      [userId, startOfDay, endOfDay]
    );
    return result;
  }

  async updateStatus(
    id: string,
    status: FoodPhotoAnalysis['analysis_status'],
    linkedFoodEntryId?: string
  ): Promise<void> {
    const now = new Date().toISOString();
    await this.db.runAsync(
      'UPDATE food_photo_analysis SET analysis_status = ?, linked_food_entry_id = ?, updated_at = ? WHERE id = ?',
      [status, linkedFoodEntryId || null, now, id]
    );
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM food_photo_analysis WHERE id = ?', [id]);
  }
}
