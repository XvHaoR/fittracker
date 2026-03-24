import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../database/services';
import { getToday } from '../../shared/utils';

export function useWorkoutTracking() {
  const [todayCount, setTodayCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) { setLoading(false); return; }
      const count = await services.getWorkoutCompletionCount(profile.id, getToday());
      setTodayCount(count);
    } catch {} finally {
      setLoading(false);
    }
  };

  const logCompletion = async (planDayId: string | null, type: 'as_planned' | 'partial' | 'extra' | 'skipped' | 'replaced', durationMin?: number) => {
    const services = getServices();
    const profile = await services.userProfile.getFirst();
    if (!profile) return;
    await services.workoutPlan.logCompletion({
      user_id: profile.id,
      plan_day_id: planDayId,
      completed_date: new Date().toISOString(),
      completion_type: type,
      perceived_effort: null,
      duration_min: durationMin || null,
      completion_ratio: type === 'as_planned' ? 1 : type === 'partial' ? 0.5 : type === 'extra' ? 1.5 : 0,
      deviation_reason: null,
      note: null,
    });
    loadData();
  };

  return { todayCount, loading, logCompletion, reload: loadData };
}
