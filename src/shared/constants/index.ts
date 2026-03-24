export const APP_NAME = 'FitTracker';
export const APP_VERSION = '1.0.0';

export const DEFAULT_UNITS = {
  weight: 'kg',
  height: 'cm',
  distance: 'km',
  water: 'ml',
};

export const GOAL_TYPES = {
  FAT_LOSS: 'fat_loss',
  MUSCLE_GAIN: 'muscle_gain',
  ENDURANCE: 'endurance',
  MAINTENANCE: 'maintenance',
  RECOMPOSITION: 'recomposition',
} as const;

export const MEAL_TYPES = {
  BREAKFAST: 'breakfast',
  LUNCH: 'lunch',
  DINNER: 'dinner',
  SNACK: 'snack',
  UNKNOWN: 'unknown',
} as const;

export const FOCUS_TYPES = {
  UPPER_BODY: 'upper_body',
  LOWER_BODY: 'lower_body',
  FULL_BODY: 'full_body',
  RUN: 'run',
  RECOVERY: 'recovery',
  REST: 'rest',
} as const;

export const COMPLETION_TYPES = {
  AS_PLANNED: 'as_planned',
  PARTIAL: 'partial',
  EXTRA: 'extra',
  SKIPPED: 'skipped',
  REPLACED: 'replaced',
} as const;

export const PLAN_STATUS = {
  ACTIVE: 'active',
  ARCHIVED: 'archived',
  REPLACED: 'replaced',
  DRAFT: 'draft',
} as const;

export const RUN_SESSION_STATUS = {
  ACTIVE: 'active',
  PAUSED: 'paused',
  COMPLETED: 'completed',
  DISCARDED: 'discarded',
  INTERRUPTED: 'interrupted',
} as const;

export const SOURCE_TYPES = {
  USER: 'user',
  AI: 'ai',
  SENSOR: 'sensor',
  DERIVED: 'derived',
  AI_ESTIMATED: 'ai_estimated',
  IMPORTED: 'imported',
  AI_CONFIRMED: 'ai_confirmed',
  AI_CORRECTED: 'ai_corrected',
  MANUAL: 'manual',
} as const;

export const QUICK_WATER_AMOUNTS = [100, 250, 500, 750];

export const DEFAULT_WATER_GOAL_ML = 2500;
export const DEFAULT_CALORIE_GOAL = 2000;
export const DEFAULT_PROTEIN_GOAL_G = 150;

export const RAW_WINDOW_DAYS = 14;
export const SUMMARY_WINDOW_DAYS = 7;

export const COLORS = {
  primary: '#3B82F6',
  secondary: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  purple: '#8B5CF6',
  gray: '#6B7280',
  lightGray: '#E5E7EB',
  background: '#F9FAFB',
  white: '#FFFFFF',
  black: '#1F2937',
};
