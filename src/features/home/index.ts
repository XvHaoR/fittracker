import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../database/services';
import { getToday } from '../../shared/utils';
import { DEFAULT_WATER_GOAL_ML, DEFAULT_CALORIE_GOAL } from '../../shared/constants';
import { UserProfile, GoalProfile, WorkoutDayPlan } from '../../shared/types/database';

export interface HomeData {
  profile: UserProfile | null;
  goal: GoalProfile | null;
  todayPlan: WorkoutDayPlan | null;
  calories: number;
  water: number;
  weight: number | null;
  workoutCount: number;
  calorieGoal: number;
  waterGoal: number;
}

export function useHomeData() {
  const [data, setData] = useState<HomeData>({
    profile: null,
    goal: null,
    todayPlan: null,
    calories: 0,
    water: 0,
    weight: null,
    workoutCount: 0,
    calorieGoal: DEFAULT_CALORIE_GOAL,
    waterGoal: DEFAULT_WATER_GOAL_ML,
  });
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const today = getToday();

      const profile = await services.userProfile.getFirst();
      if (!profile) { setLoading(false); return; }

      const userId = profile.id;
      const [goal, calories, water, latestWeight, completions, activePlan] = await Promise.all([
        services.goalProfile.getActive(userId),
        services.foodEntry.getTotalCaloriesByDate(userId, today),
        services.waterEntry.getTotalByDate(userId, today),
        services.weightEntry.getLatest(userId),
        services.getWorkoutCompletionCount(userId, today),
        services.workoutPlan.getActive(userId),
      ]);

      let todayPlan = null;
      if (activePlan) {
        todayPlan = await services.workoutPlan.getDayPlan(activePlan.id, today);
      }

      setData({
        profile,
        goal,
        todayPlan,
        calories,
        water,
        weight: latestWeight?.weight_kg ?? null,
        workoutCount: completions,
        calorieGoal: DEFAULT_CALORIE_GOAL,
        waterGoal: goal?.target_water_ml || DEFAULT_WATER_GOAL_ML,
      });
    } catch {} finally {
      setLoading(false);
    }
  };

  return { data, loading, reload: loadData };
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatFocusType(type: string): string {
  const map: Record<string, string> = {
    upper_body: 'Upper Body',
    lower_body: 'Lower Body',
    full_body: 'Full Body',
    run: 'Running',
    recovery: 'Recovery',
    rest: 'Rest Day',
  };
  return map[type] || type;
}
