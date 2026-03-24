import * as SQLite from 'expo-sqlite';

export const DATABASE_NAME = 'fittracker.db';

export const CREATE_TABLES_SQL = `
  CREATE TABLE IF NOT EXISTS user_profile (
    id TEXT PRIMARY KEY,
    nickname TEXT,
    sex TEXT,
    birth_year INTEGER,
    height_cm REAL,
    training_level TEXT,
    preferred_training_types TEXT,
    equipment_access TEXT,
    injury_notes TEXT,
    schedule_constraints TEXT,
    units_weight TEXT NOT NULL DEFAULT 'kg',
    units_height TEXT NOT NULL DEFAULT 'cm',
    units_distance TEXT NOT NULL DEFAULT 'km',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS goal_profile (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    goal_type TEXT NOT NULL,
    target_weight_kg REAL,
    weekly_weight_change_target REAL,
    target_date TEXT,
    target_calorie_strategy TEXT,
    target_protein_g REAL,
    target_water_ml REAL,
    notes TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS body_baseline (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    weight_kg REAL,
    waist_cm REAL,
    chest_cm REAL,
    hip_cm REAL,
    arm_cm REAL,
    thigh_cm REAL,
    body_fat_pct REAL,
    resting_heart_rate INTEGER,
    notes TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS weight_entry (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    measured_at TEXT NOT NULL,
    weight_kg REAL NOT NULL,
    source_type TEXT NOT NULL DEFAULT 'user',
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS body_measurement_entry (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    measured_at TEXT NOT NULL,
    waist_cm REAL,
    chest_cm REAL,
    hip_cm REAL,
    arm_cm REAL,
    thigh_cm REAL,
    calf_cm REAL,
    neck_cm REAL,
    body_fat_pct REAL,
    source_type TEXT NOT NULL DEFAULT 'user',
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS water_entry (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    logged_at TEXT NOT NULL,
    amount_ml REAL NOT NULL,
    source_type TEXT NOT NULL DEFAULT 'user',
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS workout_plan (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    duration_days INTEGER NOT NULL,
    goal_focus TEXT NOT NULL,
    status TEXT NOT NULL,
    source_type TEXT NOT NULL DEFAULT 'ai',
    based_on_goal_id TEXT,
    coach_note TEXT,
    adjustment_policy_json TEXT,
    version_no INTEGER NOT NULL DEFAULT 1,
    previous_plan_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS workout_day_plan (
    id TEXT PRIMARY KEY,
    plan_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    plan_date TEXT NOT NULL,
    focus_type TEXT NOT NULL,
    target_duration_min REAL,
    calorie_target_kcal REAL,
    protein_target_g REAL,
    water_target_ml REAL,
    coach_note TEXT,
    run_target_json TEXT,
    workout_items_json TEXT,
    status TEXT NOT NULL DEFAULT 'planned',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS workout_completion (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    plan_day_id TEXT,
    completed_date TEXT NOT NULL,
    completion_type TEXT NOT NULL,
    perceived_effort REAL,
    duration_min REAL,
    completion_ratio REAL,
    deviation_reason TEXT,
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS exercise_performed (
    id TEXT PRIMARY KEY,
    workout_completion_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT,
    sets INTEGER,
    reps_text TEXT,
    weight_value REAL,
    distance_km REAL,
    duration_min REAL,
    rest_sec REAL,
    rpe REAL,
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS food_entry (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    eaten_at TEXT NOT NULL,
    meal_type TEXT NOT NULL,
    total_calories_kcal REAL,
    protein_g REAL,
    carbs_g REAL,
    fat_g REAL,
    source_type TEXT NOT NULL,
    note TEXT,
    photo_uri TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS food_item_entry (
    id TEXT PRIMARY KEY,
    food_entry_id TEXT NOT NULL,
    item_name TEXT NOT NULL,
    estimated_amount_text TEXT,
    calories_kcal REAL,
    protein_g REAL,
    carbs_g REAL,
    fat_g REAL,
    confidence REAL,
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS food_photo_analysis (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    analyzed_at TEXT NOT NULL,
    photo_uri TEXT NOT NULL,
    model_name TEXT,
    analysis_status TEXT NOT NULL,
    raw_response_text TEXT,
    parsed_result_json TEXT,
    confidence REAL,
    uncertainties_json TEXT,
    linked_food_entry_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS run_session (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    linked_plan_day_id TEXT,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    session_status TEXT NOT NULL,
    elapsed_time_sec REAL,
    moving_time_sec REAL,
    distance_km REAL,
    avg_pace_sec_per_km REAL,
    avg_speed_kmh REAL,
    calories_kcal REAL,
    step_count INTEGER,
    route_point_count INTEGER,
    gps_quality_note TEXT,
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS run_route_point (
    id TEXT PRIMARY KEY,
    run_session_id TEXT NOT NULL,
    point_index INTEGER NOT NULL,
    recorded_at TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    altitude_m REAL,
    accuracy_m REAL,
    speed_mps REAL,
    heading_deg REAL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_plan_version (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    related_plan_id TEXT,
    related_previous_plan_id TEXT,
    event_type TEXT NOT NULL,
    request_context_json TEXT NOT NULL,
    response_schema_kind TEXT NOT NULL,
    response_schema_version TEXT NOT NULL,
    raw_response_text TEXT,
    validated_response_json TEXT NOT NULL,
    accepted INTEGER NOT NULL DEFAULT 1,
    model_name TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_adjustment_event (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    base_plan_id TEXT NOT NULL,
    triggered_by_completion_id TEXT,
    effective_from_date TEXT NOT NULL,
    deviation_type TEXT NOT NULL,
    severity_level INTEGER NOT NULL,
    change_scope TEXT NOT NULL,
    summary_text TEXT,
    old_plan_version_id TEXT,
    new_plan_version_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS weekly_summary (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    week_start_date TEXT NOT NULL,
    week_end_date TEXT NOT NULL,
    source_window_start TEXT NOT NULL,
    source_window_end TEXT NOT NULL,
    summary_schema_version TEXT NOT NULL,
    model_name TEXT,
    workout_completion_ratio REAL,
    run_completion_ratio REAL,
    calorie_alignment_ratio REAL,
    water_alignment_ratio REAL,
    weight_change_kg REAL,
    run_distance_change_km REAL,
    issues_json TEXT,
    useful_for_future_planning_json TEXT,
    raw_summary_text TEXT,
    structured_summary_json TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_setting (
    id TEXT PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    value_text TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS daily_metric_cache (
    id TEXT PRIMARY KEY,
    metric_date TEXT NOT NULL UNIQUE,
    total_water_ml REAL,
    total_calories_kcal REAL,
    workouts_completed_count INTEGER,
    run_distance_km REAL,
    latest_weight_kg REAL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_weight_entry_user_date ON weight_entry(user_id, measured_at);
  CREATE INDEX IF NOT EXISTS idx_body_measurement_user_date ON body_measurement_entry(user_id, measured_at);
  CREATE INDEX IF NOT EXISTS idx_water_entry_user_date ON water_entry(user_id, logged_at);
  CREATE INDEX IF NOT EXISTS idx_food_entry_user_date ON food_entry(user_id, eaten_at);
  CREATE INDEX IF NOT EXISTS idx_run_session_user_date ON run_session(user_id, started_at);
  CREATE INDEX IF NOT EXISTS idx_run_route_point_session ON run_route_point(run_session_id, point_index);
  CREATE INDEX IF NOT EXISTS idx_workout_day_plan_user_date ON workout_day_plan(user_id, plan_date);
  CREATE INDEX IF NOT EXISTS idx_workout_completion_user_date ON workout_completion(user_id, completed_date);
  CREATE INDEX IF NOT EXISTS idx_weekly_summary_user_date ON weekly_summary(user_id, week_start_date);
`;

export async function initializeDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(CREATE_TABLES_SQL);
}
