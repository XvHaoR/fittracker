import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { ExercisePerformed } from '../../shared/types/database';

export class ExercisePerformedService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(
    data: Omit<ExercisePerformed, 'id' | 'created_at' | 'updated_at'>
  ): Promise<ExercisePerformed> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO exercise_performed (id, workout_completion_id, name, category, sets, reps_text,
        weight_value, distance_km, duration_min, rest_sec, rpe, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.workout_completion_id,
        data.name,
        data.category,
        data.sets,
        data.reps_text,
        data.weight_value,
        data.distance_km,
        data.duration_min,
        data.rest_sec,
        data.rpe,
        data.note,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getByCompletionId(completionId: string): Promise<ExercisePerformed[]> {
    const result = await this.db.getAllAsync<ExercisePerformed>(
      'SELECT * FROM exercise_performed WHERE workout_completion_id = ? ORDER BY created_at ASC',
      [completionId]
    );
    return result;
  }

  async update(
    id: string,
    data: Partial<Omit<ExercisePerformed, 'id' | 'created_at'>>
  ): Promise<void> {
    const now = new Date().toISOString();
    const fields = Object.keys(data)
      .map(key => `${key} = ?`)
      .join(', ');
    const values = Object.values(data);

    await this.db.runAsync(`UPDATE exercise_performed SET ${fields}, updated_at = ? WHERE id = ?`, [
      ...values,
      now,
      id,
    ]);
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM exercise_performed WHERE id = ?', [id]);
  }

  async deleteByCompletionId(completionId: string): Promise<void> {
    await this.db.runAsync('DELETE FROM exercise_performed WHERE workout_completion_id = ?', [
      completionId,
    ]);
  }
}
