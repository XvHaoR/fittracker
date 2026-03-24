# Personal AI Fitness App V2 - Database Schema

## Design goals

This schema is for a local-first Android personal fitness app V2.

Goals:
- support one primary user
- persist all important health/fitness records locally
- support AI-generated plans and plan adjustments
- avoid sending full history to the model every time
- support 14-day raw window + weekly summaries
- support GPS running with route storage
- allow manual correction for AI-derived food analysis
- avoid unnecessary cloud-sync complexity in V2

## General rules

- All major tables should have:
  - id
  - created_at
  - updated_at
- Prefer ISO datetime strings or integer timestamps consistently.
- Keep source clear:
  - user
  - ai
  - sensor
  - derived
- Do not overwrite prior plan versions.
- Running route points remain separate from run session summary rows.

---

## 1. user_profile

Purpose:
Store stable personal baseline information.

Fields:
- id TEXT PRIMARY KEY
- nickname TEXT
- sex TEXT NULL
- birth_year INTEGER NULL
- height_cm REAL NULL
- training_level TEXT NULL
- preferred_training_types TEXT NULL            # JSON string array
- equipment_access TEXT NULL                    # JSON string array
- injury_notes TEXT NULL
- schedule_constraints TEXT NULL
- units_weight TEXT NOT NULL DEFAULT 'kg'
- units_height TEXT NOT NULL DEFAULT 'cm'
- units_distance TEXT NOT NULL DEFAULT 'km'
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- one row is enough for V2
- avoid storing too much derived information here

---

## 2. goal_profile

Purpose:
Store current active fitness goals.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- goal_type TEXT NOT NULL                       # fat_loss / muscle_gain / endurance / maintenance / recomposition
- target_weight_kg REAL NULL
- weekly_weight_change_target REAL NULL
- target_date TEXT NULL
- target_calorie_strategy TEXT NULL
- target_protein_g REAL NULL
- target_water_ml REAL NULL
- notes TEXT NULL
- is_active INTEGER NOT NULL DEFAULT 1
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- V2 can keep multiple historical goals, but only one active goal is typical

---

## 3. body_baseline

Purpose:
Store baseline onboarding body data.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- weight_kg REAL NULL
- waist_cm REAL NULL
- chest_cm REAL NULL
- hip_cm REAL NULL
- arm_cm REAL NULL
- thigh_cm REAL NULL
- body_fat_pct REAL NULL
- resting_heart_rate INTEGER NULL
- notes TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- use as onboarding snapshot
- later records go into dedicated tracking tables

---

## 4. weight_entry

Purpose:
Store weight history.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- measured_at TEXT NOT NULL
- weight_kg REAL NOT NULL
- source_type TEXT NOT NULL DEFAULT 'user'      # user / ai_estimated / imported
- note TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

---

## 5. body_measurement_entry

Purpose:
Store body circumference and related manual measurements.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- measured_at TEXT NOT NULL
- waist_cm REAL NULL
- chest_cm REAL NULL
- hip_cm REAL NULL
- arm_cm REAL NULL
- thigh_cm REAL NULL
- calf_cm REAL NULL
- neck_cm REAL NULL
- body_fat_pct REAL NULL
- source_type TEXT NOT NULL DEFAULT 'user'
- note TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- allow partial measurements
- V2 should not require full-body photo inference

---

## 6. water_entry

Purpose:
Store water intake events.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- logged_at TEXT NOT NULL
- amount_ml REAL NOT NULL
- source_type TEXT NOT NULL DEFAULT 'user'
- note TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- total daily water can be derived by aggregation

---

## 7. workout_plan

Purpose:
Store high-level plan blocks.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- title TEXT NULL
- start_date TEXT NOT NULL
- end_date TEXT NOT NULL
- duration_days INTEGER NOT NULL
- goal_focus TEXT NOT NULL                      # JSON string array
- status TEXT NOT NULL                          # active / archived / replaced / draft
- source_type TEXT NOT NULL DEFAULT 'ai'
- based_on_goal_id TEXT NULL
- coach_note TEXT NULL
- adjustment_policy_json TEXT NULL
- version_no INTEGER NOT NULL DEFAULT 1
- previous_plan_id TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- every accepted plan block gets its own record
- never overwrite the previous one destructively

---

## 8. workout_day_plan

Purpose:
Store day-level plan items.

Fields:
- id TEXT PRIMARY KEY
- plan_id TEXT NOT NULL
- user_id TEXT NOT NULL
- plan_date TEXT NOT NULL
- focus_type TEXT NOT NULL                      # upper_body / lower_body / full_body / run / recovery / rest
- target_duration_min REAL NULL
- calorie_target_kcal REAL NULL
- protein_target_g REAL NULL
- water_target_ml REAL NULL
- coach_note TEXT NULL
- run_target_json TEXT NULL
- workout_items_json TEXT NULL
- status TEXT NOT NULL DEFAULT 'planned'        # planned / adjusted / skipped / completed / replaced
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- JSON fields keep V2 flexible
- workout_items_json can store sets/reps/rpe instructions

---

## 9. workout_completion

Purpose:
Store actual completion result for a planned or ad hoc workout.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- plan_day_id TEXT NULL
- completed_date TEXT NOT NULL
- completion_type TEXT NOT NULL                 # as_planned / partial / extra / skipped / replaced
- perceived_effort REAL NULL
- duration_min REAL NULL
- completion_ratio REAL NULL                    # 0-1 or >1 if over-completed
- deviation_reason TEXT NULL
- note TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- this is the main input for AI plan adjustment

---

## 10. exercise_performed

Purpose:
Store detailed exercises actually performed in a workout.

Fields:
- id TEXT PRIMARY KEY
- workout_completion_id TEXT NOT NULL
- name TEXT NOT NULL
- category TEXT NULL
- sets INTEGER NULL
- reps_text TEXT NULL
- weight_value REAL NULL
- distance_km REAL NULL
- duration_min REAL NULL
- rest_sec REAL NULL
- rpe REAL NULL
- note TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- supports both gym and cardio-style items

---

## 11. food_entry

Purpose:
Store final accepted meal records.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- eaten_at TEXT NOT NULL
- meal_type TEXT NOT NULL                       # breakfast / lunch / dinner / snack / unknown
- total_calories_kcal REAL NULL
- protein_g REAL NULL
- carbs_g REAL NULL
- fat_g REAL NULL
- source_type TEXT NOT NULL                     # manual / ai_confirmed / ai_corrected
- note TEXT NULL
- photo_uri TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- this table stores accepted final truth for the meal
- do not store uncertain AI guesses here before confirmation

---

## 12. food_item_entry

Purpose:
Store the food items belonging to a meal.

Fields:
- id TEXT PRIMARY KEY
- food_entry_id TEXT NOT NULL
- item_name TEXT NOT NULL
- estimated_amount_text TEXT NULL
- calories_kcal REAL NULL
- protein_g REAL NULL
- carbs_g REAL NULL
- fat_g REAL NULL
- confidence REAL NULL
- note TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

---

## 13. food_photo_analysis

Purpose:
Store raw or intermediate AI analysis for meal photos before user confirmation.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- analyzed_at TEXT NOT NULL
- photo_uri TEXT NOT NULL
- model_name TEXT NULL
- analysis_status TEXT NOT NULL                # pending / parsed / failed / confirmed / corrected
- raw_response_text TEXT NULL
- parsed_result_json TEXT NULL
- confidence REAL NULL
- uncertainties_json TEXT NULL
- linked_food_entry_id TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- separate intermediate AI interpretation from final meal record

---

## 14. run_session

Purpose:
Store running session summary.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- linked_plan_day_id TEXT NULL
- started_at TEXT NOT NULL
- ended_at TEXT NULL
- session_status TEXT NOT NULL                 # active / paused / completed / discarded / interrupted
- elapsed_time_sec REAL NULL
- moving_time_sec REAL NULL
- distance_km REAL NULL
- avg_pace_sec_per_km REAL NULL
- avg_speed_kmh REAL NULL
- calories_kcal REAL NULL
- step_count INTEGER NULL
- route_point_count INTEGER NULL
- gps_quality_note TEXT NULL
- note TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- running summary stays here
- detailed route points go to a separate table

---

## 15. run_route_point

Purpose:
Store ordered route points for a run.

Fields:
- id TEXT PRIMARY KEY
- run_session_id TEXT NOT NULL
- point_index INTEGER NOT NULL
- recorded_at TEXT NOT NULL
- latitude REAL NOT NULL
- longitude REAL NOT NULL
- altitude_m REAL NULL
- accuracy_m REAL NULL
- speed_mps REAL NULL
- heading_deg REAL NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- index route points for rendering
- simplify only for display if needed, not by overwriting raw route blindly

---

## 16. ai_plan_version

Purpose:
Store versioned AI planning and adjustment artifacts.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- related_plan_id TEXT NULL
- related_previous_plan_id TEXT NULL
- event_type TEXT NOT NULL                     # initial_plan / adjustment / weekly_replan
- request_context_json TEXT NOT NULL
- response_schema_kind TEXT NOT NULL
- response_schema_version TEXT NOT NULL
- raw_response_text TEXT NULL
- validated_response_json TEXT NOT NULL
- accepted INTEGER NOT NULL DEFAULT 1
- model_name TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- critical for traceability
- lets you inspect why a plan changed

---

## 17. ai_adjustment_event

Purpose:
Store plan deviation analysis and applied scope.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- base_plan_id TEXT NOT NULL
- triggered_by_completion_id TEXT NULL
- effective_from_date TEXT NOT NULL
- deviation_type TEXT NOT NULL                 # under_complete / over_complete / skipped / replaced / fatigue / injury / diet_mismatch
- severity_level INTEGER NOT NULL              # 0 / 1 / 2 / 3
- change_scope TEXT NOT NULL                   # none / next_3_days / remaining_week / remaining_block
- summary_text TEXT NULL
- old_plan_version_id TEXT NULL
- new_plan_version_id TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

---

## 18. weekly_summary

Purpose:
Compress historical raw data into summary memory.

Fields:
- id TEXT PRIMARY KEY
- user_id TEXT NOT NULL
- week_start_date TEXT NOT NULL
- week_end_date TEXT NOT NULL
- source_window_start TEXT NOT NULL
- source_window_end TEXT NOT NULL
- summary_schema_version TEXT NOT NULL
- model_name TEXT NULL
- workout_completion_ratio REAL NULL
- run_completion_ratio REAL NULL
- calorie_alignment_ratio REAL NULL
- water_alignment_ratio REAL NULL
- weight_change_kg REAL NULL
- run_distance_change_km REAL NULL
- issues_json TEXT NULL
- useful_for_future_planning_json TEXT NULL
- raw_summary_text TEXT NULL
- structured_summary_json TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- older history can be summarized here
- later AI planning uses summaries plus recent 14-day raw events

---

## 19. app_setting

Purpose:
Store local app configuration.

Fields:
- id TEXT PRIMARY KEY
- key TEXT NOT NULL UNIQUE
- value_text TEXT NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Recommended keys:
- ai_base_url
- ai_model_name
- daily_water_goal_ml
- running_auto_pause_enabled
- summary_window_days
- raw_window_days

Notes:
- sensitive data like api key should be stored in secure storage, not plain settings table

---

## 20. daily_metric_cache (optional)

Purpose:
Speed up dashboard queries.

Fields:
- id TEXT PRIMARY KEY
- metric_date TEXT NOT NULL UNIQUE
- total_water_ml REAL NULL
- total_calories_kcal REAL NULL
- workouts_completed_count INTEGER NULL
- run_distance_km REAL NULL
- latest_weight_kg REAL NULL
- created_at TEXT NOT NULL
- updated_at TEXT NOT NULL

Notes:
- optional optimization table
- can be derived later if not needed initially

---

## Suggested indexes

Recommended indexes:
- weight_entry(user_id, measured_at)
- body_measurement_entry(user_id, measured_at)
- water_entry(user_id, logged_at)
- food_entry(user_id, eaten_at)
- run_session(user_id, started_at)
- run_route_point(run_session_id, point_index)
- workout_day_plan(user_id, plan_date)
- workout_completion(user_id, completed_date)
- weekly_summary(user_id, week_start_date)

---

## Suggested implementation order

1. user_profile
2. goal_profile
3. body_baseline
4. weight_entry
5. body_measurement_entry
6. water_entry
7. workout_plan
8. workout_day_plan
9. workout_completion
10. exercise_performed
11. food_entry
12. food_item_entry
13. food_photo_analysis
14. run_session
15. run_route_point
16. ai_plan_version
17. ai_adjustment_event
18. weekly_summary
19. app_setting

---

## V2 decisions

- local-first only
- no cloud sync fields required for now
- no multi-user complexity beyond user_id consistency
- body-photo auto-analysis is not a required schema dependency
- 14-day raw + weekly summary is the default memory strategy