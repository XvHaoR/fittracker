/** A single logged exercise row (one exercise_performed joined to its completion). */
export interface PerformanceRow {
  id: string;
  workoutCompletionId: string;
  name: string;
  category: string | null;
  sets: number | null;
  repsText: string | null;
  weightKg: number | null;
  /** Local calendar date YYYY-MM-DD of the completion. */
  completedDate: string;
}

export interface BestRecord {
  weight: number;
  reps: number;
  date: string;
}

export interface ExercisePRSummary {
  name: string;
  category: string | null;
  totalSets: number;
  totalReps: number;
  lastLoggedDate: string | null;
  bestWeight: BestRecord | null;
  bestE1RM: { e1rm: number; weight: number; reps: number; date: string } | null;
  bestVolume: { volume: number; sets: number; date: string } | null;
  maxRepsAtWeight: BestRecord | null;
}

export type PRMetric = 'weight' | 'e1rm' | 'volume';

export interface PRHit {
  name: string;
  metric: PRMetric;
  value: number;
  previousBest: number | null;
  date: string;
}

export interface OverloadSuggestion {
  name: string;
  previousWeightKg: number | null;
  previousReps: number | null;
  plannedRepsText: string | null;
  suggestedWeightKg: number | null;
  canIncrease: boolean;
  reason: string;
}
