export interface UserProfile {
  id: string;
  nickname: string | null;
  sex: string | null;
  birth_year: number | null;
  height_cm: number | null;
  training_level: string | null;
  preferred_training_types: string | null;
  equipment_access: string | null;
  injury_notes: string | null;
  schedule_constraints: string | null;
  units_weight: string;
  units_height: string;
  units_distance: string;
  created_at: string;
  updated_at: string;
}

export interface GoalProfile {
  id: string;
  user_id: string;
  goal_type: 'fat_loss' | 'muscle_gain' | 'endurance' | 'maintenance' | 'recomposition';
  target_weight_kg: number | null;
  weekly_weight_change_target: number | null;
  target_date: string | null;
  target_calorie_strategy: string | null;
  target_protein_g: number | null;
  target_water_ml: number | null;
  notes: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface BodyBaseline {
  id: string;
  user_id: string;
  weight_kg: number | null;
  waist_cm: number | null;
  chest_cm: number | null;
  hip_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  body_fat_pct: number | null;
  resting_heart_rate: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeightEntry {
  id: string;
  user_id: string;
  measured_at: string;
  weight_kg: number;
  source_type: 'user' | 'ai_estimated' | 'imported';
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface BodyMeasurementEntry {
  id: string;
  user_id: string;
  measured_at: string;
  waist_cm: number | null;
  chest_cm: number | null;
  hip_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  calf_cm: number | null;
  neck_cm: number | null;
  body_fat_pct: number | null;
  source_type: 'user' | 'ai_estimated' | 'imported';
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface WaterEntry {
  id: string;
  user_id: string;
  logged_at: string;
  amount_ml: number;
  source_type: 'user' | 'sensor' | 'derived';
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkoutPlan {
  id: string;
  user_id: string;
  title: string | null;
  start_date: string;
  end_date: string;
  duration_days: number;
  goal_focus: string;
  status: 'active' | 'archived' | 'replaced' | 'draft';
  source_type: 'ai' | 'manual';
  based_on_goal_id: string | null;
  coach_note: string | null;
  adjustment_policy_json: string | null;
  version_no: number;
  previous_plan_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkoutDayPlan {
  id: string;
  plan_id: string;
  user_id: string;
  plan_date: string;
  focus_type: 'upper_body' | 'lower_body' | 'full_body' | 'run' | 'recovery' | 'rest';
  target_duration_min: number | null;
  calorie_target_kcal: number | null;
  protein_target_g: number | null;
  water_target_ml: number | null;
  coach_note: string | null;
  run_target_json: string | null;
  workout_items_json: string | null;
  status: 'planned' | 'adjusted' | 'skipped' | 'completed' | 'replaced';
  created_at: string;
  updated_at: string;
}

export interface WorkoutCompletion {
  id: string;
  user_id: string;
  plan_day_id: string | null;
  completed_date: string;
  completion_type: 'as_planned' | 'partial' | 'extra' | 'skipped' | 'replaced';
  perceived_effort: number | null;
  duration_min: number | null;
  completion_ratio: number | null;
  deviation_reason: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExercisePerformed {
  id: string;
  workout_completion_id: string;
  name: string;
  category: string | null;
  sets: number | null;
  reps_text: string | null;
  weight_value: number | null;
  distance_km: number | null;
  duration_min: number | null;
  rest_sec: number | null;
  rpe: number | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface FoodEntry {
  id: string;
  user_id: string;
  eaten_at: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'unknown';
  total_calories_kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  source_type: 'manual' | 'ai_confirmed' | 'ai_corrected';
  note: string | null;
  photo_uri: string | null;
  created_at: string;
  updated_at: string;
}

export interface FoodItemEntry {
  id: string;
  food_entry_id: string;
  item_name: string;
  estimated_amount_text: string | null;
  calories_kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  confidence: number | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface FoodPhotoAnalysis {
  id: string;
  user_id: string;
  analyzed_at: string;
  photo_uri: string;
  model_name: string | null;
  analysis_status: 'pending' | 'parsed' | 'failed' | 'confirmed' | 'corrected';
  raw_response_text: string | null;
  parsed_result_json: string | null;
  confidence: number | null;
  uncertainties_json: string | null;
  linked_food_entry_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface RunSession {
  id: string;
  user_id: string;
  linked_plan_day_id: string | null;
  started_at: string;
  ended_at: string | null;
  session_status: 'active' | 'paused' | 'completed' | 'discarded' | 'interrupted';
  elapsed_time_sec: number | null;
  moving_time_sec: number | null;
  distance_km: number | null;
  avg_pace_sec_per_km: number | null;
  avg_speed_kmh: number | null;
  calories_kcal: number | null;
  step_count: number | null;
  route_point_count: number | null;
  gps_quality_note: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface RunRoutePoint {
  id: string;
  run_session_id: string;
  point_index: number;
  recorded_at: string;
  latitude: number;
  longitude: number;
  altitude_m: number | null;
  accuracy_m: number | null;
  speed_mps: number | null;
  heading_deg: number | null;
  created_at: string;
  updated_at: string;
}

export interface AIPlanVersion {
  id: string;
  user_id: string;
  related_plan_id: string | null;
  related_previous_plan_id: string | null;
  event_type: 'initial_plan' | 'adjustment' | 'weekly_replan';
  request_context_json: string;
  response_schema_kind: string;
  response_schema_version: string;
  raw_response_text: string | null;
  validated_response_json: string;
  accepted: number;
  model_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface AIAdjustmentEvent {
  id: string;
  user_id: string;
  base_plan_id: string;
  triggered_by_completion_id: string | null;
  effective_from_date: string;
  deviation_type:
    | 'under_complete'
    | 'over_complete'
    | 'skipped'
    | 'replaced'
    | 'fatigue'
    | 'injury'
    | 'diet_mismatch';
  severity_level: 0 | 1 | 2 | 3;
  change_scope: 'none' | 'next_3_days' | 'remaining_week' | 'remaining_block';
  summary_text: string | null;
  old_plan_version_id: string | null;
  new_plan_version_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeeklySummary {
  id: string;
  user_id: string;
  week_start_date: string;
  week_end_date: string;
  source_window_start: string;
  source_window_end: string;
  summary_schema_version: string;
  model_name: string | null;
  workout_completion_ratio: number | null;
  run_completion_ratio: number | null;
  calorie_alignment_ratio: number | null;
  water_alignment_ratio: number | null;
  weight_change_kg: number | null;
  run_distance_change_km: number | null;
  issues_json: string | null;
  useful_for_future_planning_json: string | null;
  raw_summary_text: string | null;
  structured_summary_json: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppSetting {
  id: string;
  key: string;
  value_text: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyMetricCache {
  id: string;
  metric_date: string;
  total_water_ml: number | null;
  total_calories_kcal: number | null;
  workouts_completed_count: number | null;
  run_distance_km: number | null;
  latest_weight_kg: number | null;
  created_at: string;
  updated_at: string;
}
