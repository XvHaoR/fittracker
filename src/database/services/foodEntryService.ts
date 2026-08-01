import { generateId, getLocalDayRangeUTC } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { FoodEntry, FoodItemEntry } from '../../shared/types/database';

export class FoodEntryService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(data: Omit<FoodEntry, 'id' | 'created_at' | 'updated_at'>): Promise<FoodEntry> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO food_entry (id, user_id, eaten_at, meal_type, total_calories_kcal, protein_g,
        carbs_g, fat_g, source_type, note, photo_uri, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.eaten_at,
        data.meal_type,
        data.total_calories_kcal,
        data.protein_g,
        data.carbs_g,
        data.fat_g,
        data.source_type,
        data.note,
        data.photo_uri,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getByDate(userId: string, date: string): Promise<FoodEntry[]> {
    const { start, end } = getLocalDayRangeUTC(date);

    const result = await this.db.getAllAsync<FoodEntry>(
      'SELECT * FROM food_entry WHERE user_id = ? AND eaten_at >= ? AND eaten_at <= ? ORDER BY eaten_at ASC',
      [userId, start, end]
    );
    return result;
  }

  async getTotalCaloriesByDate(userId: string, date: string): Promise<number> {
    const { start, end } = getLocalDayRangeUTC(date);

    const result = await this.db.getFirstAsync<{ total: number }>(
      'SELECT COALESCE(SUM(total_calories_kcal), 0) as total FROM food_entry WHERE user_id = ? AND eaten_at >= ? AND eaten_at <= ?',
      [userId, start, end]
    );
    return result?.total || 0;
  }

  async addFoodItem(
    foodEntryId: string,
    data: Omit<FoodItemEntry, 'id' | 'food_entry_id' | 'created_at' | 'updated_at'>
  ): Promise<FoodItemEntry> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO food_item_entry (id, food_entry_id, item_name, estimated_amount_text, calories_kcal,
        protein_g, carbs_g, fat_g, confidence, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        foodEntryId,
        data.item_name,
        data.estimated_amount_text,
        data.calories_kcal,
        data.protein_g,
        data.carbs_g,
        data.fat_g,
        data.confidence,
        data.note,
        now,
        now,
      ]
    );

    return { ...data, id, food_entry_id: foodEntryId, created_at: now, updated_at: now };
  }

  async getFoodItems(foodEntryId: string): Promise<FoodItemEntry[]> {
    const result = await this.db.getAllAsync<FoodItemEntry>(
      'SELECT * FROM food_item_entry WHERE food_entry_id = ? ORDER BY created_at ASC',
      [foodEntryId]
    );
    return result;
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM food_item_entry WHERE food_entry_id = ?', [id]);
    await this.db.runAsync('DELETE FROM food_entry WHERE id = ?', [id]);
  }
}
