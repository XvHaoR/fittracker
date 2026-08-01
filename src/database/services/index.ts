import * as SQLite from 'expo-sqlite';
import { getLocalDayRangeUTC } from '../../shared/utils';
import { UserProfileService } from './userProfileService';
import { GoalProfileService } from './goalProfileService';
import { BodyBaselineService } from './bodyBaselineService';
import { BodyMeasurementService } from './bodyMeasurementService';
import { WaterEntryService } from './waterEntryService';
import { WeightEntryService } from './weightEntryService';
import { FoodEntryService } from './foodEntryService';
import { FoodPhotoAnalysisService } from './foodPhotoAnalysisService';
import { WorkoutPlanService } from './workoutPlanService';
import { ExercisePerformedService } from './exercisePerformedService';
import { RunSessionService } from './runSessionService';
import { AppSettingService } from './appSettingService';
import { AIService } from './aiService';
import { AIAdjustmentEventService } from './aiAdjustmentEventService';
import { WeeklySummaryService } from './weeklySummaryService';
import { DailyMetricCacheService } from './dailyMetricCacheService';
import { ExerciseStatsService } from './exerciseStatsService';

export class DatabaseServices {
  private db: SQLite.SQLiteDatabase;
  public userProfile: UserProfileService;
  public goalProfile: GoalProfileService;
  public bodyBaseline: BodyBaselineService;
  public bodyMeasurement: BodyMeasurementService;
  public waterEntry: WaterEntryService;
  public weightEntry: WeightEntryService;
  public foodEntry: FoodEntryService;
  public foodPhotoAnalysis: FoodPhotoAnalysisService;
  public workoutPlan: WorkoutPlanService;
  public exercisePerformed: ExercisePerformedService;
  public runSession: RunSessionService;
  public appSetting: AppSettingService;
  public ai: AIService;
  public aiAdjustmentEvent: AIAdjustmentEventService;
  public weeklySummary: WeeklySummaryService;
  public dailyMetricCache: DailyMetricCacheService;
  public exerciseStats: ExerciseStatsService;

  constructor(db: SQLite.SQLiteDatabase) {
    this.db = db;
    this.userProfile = new UserProfileService(db);
    this.goalProfile = new GoalProfileService(db);
    this.bodyBaseline = new BodyBaselineService(db);
    this.bodyMeasurement = new BodyMeasurementService(db);
    this.waterEntry = new WaterEntryService(db);
    this.weightEntry = new WeightEntryService(db);
    this.foodEntry = new FoodEntryService(db);
    this.foodPhotoAnalysis = new FoodPhotoAnalysisService(db);
    this.workoutPlan = new WorkoutPlanService(db);
    this.exercisePerformed = new ExercisePerformedService(db);
    this.runSession = new RunSessionService(db);
    this.appSetting = new AppSettingService(db);
    this.ai = new AIService(db);
    this.aiAdjustmentEvent = new AIAdjustmentEventService(db);
    this.weeklySummary = new WeeklySummaryService(db);
    this.dailyMetricCache = new DailyMetricCacheService(db);
    this.exerciseStats = new ExerciseStatsService(db);
  }

  async getWorkoutCompletionCount(userId: string, date: string): Promise<number> {
    const { start, end } = getLocalDayRangeUTC(date);
    const result = (await this.db.getFirstAsync(
      'SELECT COUNT(*) as count FROM workout_completion WHERE user_id = ? AND completed_date >= ? AND completed_date <= ?',
      [userId, start, end]
    )) as { count: number } | null;
    return result?.count || 0;
  }

  async getRunStatsThisWeek(userId: string): Promise<{ count: number; totalDistance: number }> {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1));
    monday.setHours(0, 0, 0, 0);

    const result = (await this.db.getFirstAsync(
      `SELECT COUNT(*) as count, COALESCE(SUM(distance_km), 0) as totalDistance
       FROM run_session WHERE user_id = ? AND started_at >= ? AND session_status = 'completed'`,
      [userId, monday.toISOString()]
    )) as { count: number; totalDistance: number } | null;
    return { count: result?.count || 0, totalDistance: result?.totalDistance || 0 };
  }
}

let services: DatabaseServices | null = null;

export function initializeServices(db: SQLite.SQLiteDatabase): DatabaseServices {
  if (!services) {
    services = new DatabaseServices(db);
  }
  return services;
}

export function getServices(): DatabaseServices {
  if (!services) {
    throw new Error('Database services not initialized. Call initializeServices() first.');
  }
  return services;
}
