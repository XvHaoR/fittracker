import { useState, useCallback } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Alert } from 'react-native';
import { getServices } from '../../database/services';
import { getToday, addDays, formatDisplayDate } from '../../shared/utils';
import { WorkoutDayPlan } from '../../shared/types/database';

export function usePlanData() {
  const [plan, setPlan] = useState<any>(null);
  const [weekDays, setWeekDays] = useState<WorkoutDayPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) return;

      const activePlan = await services.workoutPlan.getActive(profile.id);
      setPlan(activePlan);

      if (activePlan) {
        const today = getToday();
        const days = await services.workoutPlan.getWeekDayPlans(activePlan.id, today);
        setWeekDays(days);
      }
    } catch {} finally {
      setLoading(false);
    }
  };

  const markDayComplete = async (dayPlan: WorkoutDayPlan) => {
    const services = getServices();
    const profile = await services.userProfile.getFirst();
    if (!profile) return;

    await services.workoutPlan.markDayComplete(dayPlan.id, 'completed');
    await services.workoutPlan.logCompletion({
      user_id: profile.id,
      plan_day_id: dayPlan.id,
      completed_date: new Date().toISOString(),
      completion_type: 'as_planned',
      perceived_effort: null,
      duration_min: dayPlan.target_duration_min,
      completion_ratio: 1,
      deviation_reason: null,
      note: null,
    });
    loadData();
  };

  const skipDay = async (dayPlan: WorkoutDayPlan) => {
    const services = getServices();
    await services.workoutPlan.markDayComplete(dayPlan.id, 'skipped');
    loadData();
  };

  const generatePlan = async () => {
    setGenerating(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      const goal = profile ? await services.goalProfile.getActive(profile.id) : null;

      if (!profile || !goal) {
        Alert.alert('Missing Data', 'Please complete your profile and goals first.');
        return;
      }

      const now = new Date();
      const startDate = getToday();
      const endDate = addDays(now, 27).toISOString().split('T')[0];

      const planData = await services.workoutPlan.create({
        user_id: profile.id,
        title: `${goal.goal_type.replace('_', ' ')} Plan`,
        start_date: startDate,
        end_date: endDate,
        duration_days: 28,
        goal_focus: JSON.stringify([goal.goal_type]),
        status: 'active',
        source_type: 'ai',
        based_on_goal_id: goal.id,
        coach_note: null,
        adjustment_policy_json: null,
        version_no: 1,
        previous_plan_id: null,
      });

      const focusTypes = ['upper_body', 'lower_body', 'rest', 'full_body', 'run', 'rest', 'recovery'];
      let workoutIndex = 0;

      for (let i = 0; i < 28; i++) {
        const planDate = addDays(now, i).toISOString().split('T')[0];
        const dayOfWeek = new Date(planDate).getDay();

        let focusType: string;
        if (dayOfWeek === 0 || dayOfWeek === 6) {
          focusType = i % 2 === 0 ? 'rest' : 'recovery';
        } else {
          focusType = focusTypes[workoutIndex % focusTypes.length];
          workoutIndex++;
        }

        await services.workoutPlan.createDayPlan({
          plan_id: planData.id,
          user_id: profile.id,
          plan_date: planDate,
          focus_type: focusType as any,
          target_duration_min: focusType === 'rest' ? null : 45,
          calorie_target_kcal: 2000,
          protein_target_g: null,
          water_target_ml: 2500,
          coach_note: null,
          run_target_json: focusType === 'run' ? JSON.stringify({ distance_km: 3, pace_target: '6:00' }) : null,
          workout_items_json: null,
          status: 'planned',
        });
      }

      loadData();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setGenerating(false);
    }
  };

  return { plan, weekDays, loading, generating, markDayComplete, skipDay, generatePlan, reload: loadData };
}

export function formatFocusType(type: string): string {
  const map: Record<string, string> = {
    upper_body: 'Upper Body',
    lower_body: 'Lower Body',
    full_body: 'Full Body',
    run: 'Running',
    recovery: 'Active Recovery',
    rest: 'Rest Day',
  };
  return map[type] || type;
}
