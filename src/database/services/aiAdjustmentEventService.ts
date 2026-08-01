import { generateId } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { AIAdjustmentEvent } from '../../shared/types/database';

export class AIAdjustmentEventService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(
    data: Omit<AIAdjustmentEvent, 'id' | 'created_at' | 'updated_at'>
  ): Promise<AIAdjustmentEvent> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO ai_adjustment_event (id, user_id, base_plan_id, triggered_by_completion_id, effective_from_date,
        deviation_type, severity_level, change_scope, summary_text, old_plan_version_id, new_plan_version_id,
        created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.base_plan_id,
        data.triggered_by_completion_id,
        data.effective_from_date,
        data.deviation_type,
        data.severity_level,
        data.change_scope,
        data.summary_text,
        data.old_plan_version_id,
        data.new_plan_version_id,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getByPlanId(planId: string): Promise<AIAdjustmentEvent[]> {
    const result = await this.db.getAllAsync<AIAdjustmentEvent>(
      'SELECT * FROM ai_adjustment_event WHERE base_plan_id = ? ORDER BY created_at DESC',
      [planId]
    );
    return result;
  }

  async getByUserId(userId: string, limit: number = 20): Promise<AIAdjustmentEvent[]> {
    const result = await this.db.getAllAsync<AIAdjustmentEvent>(
      'SELECT * FROM ai_adjustment_event WHERE user_id = ? ORDER BY created_at DESC LIMIT ?',
      [userId, limit]
    );
    return result;
  }

  async delete(id: string): Promise<void> {
    await this.db.runAsync('DELETE FROM ai_adjustment_event WHERE id = ?', [id]);
  }
}
