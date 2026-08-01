import { formatLocalDate, generateId, getLocalDayRangeUTC } from '../../shared/utils';
import * as SQLite from 'expo-sqlite';
import { WorkoutPlan, WorkoutDayPlan, WorkoutCompletion } from '../../shared/types/database';

export class WorkoutPlanService {
  constructor(private db: SQLite.SQLiteDatabase) {}

  async create(data: Omit<WorkoutPlan, 'id' | 'created_at' | 'updated_at'>): Promise<WorkoutPlan> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO workout_plan (id, user_id, title, start_date, end_date, duration_days, goal_focus,
        status, source_type, based_on_goal_id, coach_note, adjustment_policy_json, version_no,
        previous_plan_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.title,
        data.start_date,
        data.end_date,
        data.duration_days,
        data.goal_focus,
        data.status,
        data.source_type,
        data.based_on_goal_id,
        data.coach_note,
        data.adjustment_policy_json,
        data.version_no,
        data.previous_plan_id,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getActive(userId: string): Promise<WorkoutPlan | null> {
    const result = await this.db.getFirstAsync<WorkoutPlan>(
      'SELECT * FROM workout_plan WHERE user_id = ? AND status = ? ORDER BY created_at DESC LIMIT 1',
      [userId, 'active']
    );
    return result;
  }

  async getAll(userId: string): Promise<WorkoutPlan[]> {
    const result = await this.db.getAllAsync<WorkoutPlan>(
      'SELECT * FROM workout_plan WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );
    return result;
  }

  async updateStatus(id: string, status: WorkoutPlan['status']): Promise<void> {
    const now = new Date().toISOString();
    await this.db.runAsync('UPDATE workout_plan SET status = ?, updated_at = ? WHERE id = ?', [
      status,
      now,
      id,
    ]);
  }

  async archiveActivePlans(
    userId: string,
    status: 'archived' | 'replaced' = 'archived'
  ): Promise<void> {
    const now = new Date().toISOString();
    await this.db.runAsync(
      'UPDATE workout_plan SET status = ?, updated_at = ? WHERE user_id = ? AND status = ?',
      [status, now, userId, 'active']
    );
  }

  async createDayPlan(
    data: Omit<WorkoutDayPlan, 'id' | 'created_at' | 'updated_at'>
  ): Promise<WorkoutDayPlan> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO workout_day_plan (id, plan_id, user_id, plan_date, focus_type, target_duration_min,
        calorie_target_kcal, protein_target_g, water_target_ml, coach_note, run_target_json,
        workout_items_json, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.plan_id,
        data.user_id,
        data.plan_date,
        data.focus_type,
        data.target_duration_min,
        data.calorie_target_kcal,
        data.protein_target_g,
        data.water_target_ml,
        data.coach_note,
        data.run_target_json,
        data.workout_items_json,
        data.status,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getDayPlan(planId: string, date: string): Promise<WorkoutDayPlan | null> {
    const result = await this.db.getFirstAsync<WorkoutDayPlan>(
      'SELECT * FROM workout_day_plan WHERE plan_id = ? AND plan_date = ? LIMIT 1',
      [planId, date]
    );
    return result;
  }

  async getWeekDayPlans(planId: string, startDate: string): Promise<WorkoutDayPlan[]> {
    const result = await this.db.getAllAsync<WorkoutDayPlan>(
      `SELECT * FROM workout_day_plan WHERE plan_id = ? AND plan_date >= ? AND plan_date < date(?, '+7 days')
       ORDER BY plan_date ASC`,
      [planId, startDate, startDate]
    );
    return result;
  }

  /** Fraction of planned (non-rest) training days in a local-date window that were completed. */
  async getWeeklyCompletionRatio(
    userId: string,
    fromDate: string,
    toDate: string
  ): Promise<number> {
    const { start } = getLocalDayRangeUTC(fromDate);
    const { end } = getLocalDayRangeUTC(toDate);
    const completions = await this.db.getAllAsync<{ completed_date: string }>(
      `SELECT completed_date FROM workout_completion
       WHERE user_id = ? AND completion_type != 'skipped' AND completed_date >= ? AND completed_date <= ?`,
      [userId, start, end]
    );
    const planned = await this.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) as c FROM workout_day_plan
       WHERE user_id = ? AND plan_date >= ? AND plan_date <= ? AND focus_type != 'rest' AND status != 'skipped'`,
      [userId, fromDate, toDate]
    );

    const completedDays = new Set(
      completions.map(row => formatLocalDate(new Date(row.completed_date)))
    ).size;
    const plannedDays = planned?.c ?? 0;
    if (plannedDays <= 0) {
      return Math.min(1, completedDays / 7);
    }
    return Math.min(1, completedDays / plannedDays);
  }

  async markDayComplete(planDayId: string, status: 'completed' | 'skipped'): Promise<void> {
    const now = new Date().toISOString();
    await this.db.runAsync('UPDATE workout_day_plan SET status = ?, updated_at = ? WHERE id = ?', [
      status,
      now,
      planDayId,
    ]);
  }

  async logCompletion(
    data: Omit<WorkoutCompletion, 'id' | 'created_at' | 'updated_at'>
  ): Promise<WorkoutCompletion> {
    const id = generateId();
    const now = new Date().toISOString();

    await this.db.runAsync(
      `INSERT INTO workout_completion (id, user_id, plan_day_id, completed_date, completion_type,
        perceived_effort, duration_min, completion_ratio, deviation_reason, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.plan_day_id,
        data.completed_date,
        data.completion_type,
        data.perceived_effort,
        data.duration_min,
        data.completion_ratio,
        data.deviation_reason,
        data.note,
        now,
        now,
      ]
    );

    return { ...data, id, created_at: now, updated_at: now };
  }

  async getCompletionByPlanDayId(planDayId: string): Promise<WorkoutCompletion | null> {
    const result = await this.db.getFirstAsync<WorkoutCompletion>(
      'SELECT * FROM workout_completion WHERE plan_day_id = ? ORDER BY created_at DESC LIMIT 1',
      [planDayId]
    );
    return result;
  }

  async updateCompletion(
    id: string,
    data: Partial<Omit<WorkoutCompletion, 'id' | 'created_at'>>
  ): Promise<void> {
    if (Object.keys(data).length === 0) {
      return;
    }

    const now = new Date().toISOString();
    const fields = Object.keys(data)
      .map(key => `${key} = ?`)
      .join(', ');
    const values = Object.values(data);

    await this.db.runAsync(`UPDATE workout_completion SET ${fields}, updated_at = ? WHERE id = ?`, [
      ...values,
      now,
      id,
    ]);
  }
}
