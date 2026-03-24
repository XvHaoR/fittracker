import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../database/services';
import { getToday, addDays } from '../../shared/utils';

export function useWeeklySummary() {
  const [stats, setStats] = useState({
    workoutCompletion: 0,
    runCompletion: 0,
    calorieAlignment: 0,
    waterAlignment: 0,
    weightChange: 0,
    runDistance: 0,
    mealDays: 0,
    waterDays: 0,
  });
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) { setLoading(false); return; }

      const today = new Date();
      const todayStr = getToday();
      const weekAgoStr = addDays(today, -7).toISOString().split('T')[0];

      const [runs, weights] = await Promise.all([
        services.runSession.getHistory(profile.id, 50),
        services.weightEntry.getHistory(profile.id, 14),
      ]);

      const weekRuns = runs.filter((r: any) => {
        const d = new Date(r.started_at).toISOString().split('T')[0];
        return d >= weekAgoStr && d <= todayStr && r.session_status === 'completed';
      });
      const totalRunDist = weekRuns.reduce((s: number, r: any) => s + (r.distance_km || 0), 0);

      let weightChange = 0;
      if (weights.length >= 2) {
        weightChange = weights[0].weight_kg - weights[Math.min(weights.length - 1, 6)].weight_kg;
      }

      let mealDays = 0;
      let waterDays = 0;
      for (let i = 0; i < 7; i++) {
        const d = addDays(today, -i).toISOString().split('T')[0];
        const [cal, wt] = await Promise.all([
          services.foodEntry.getTotalCaloriesByDate(profile.id, d),
          services.waterEntry.getTotalByDate(profile.id, d),
        ]);
        if (cal > 0) mealDays++;
        if (wt >= 2500) waterDays++;
      }

      setStats({
        workoutCompletion: 0.7,
        runCompletion: weekRuns.length / 3,
        calorieAlignment: mealDays / 7,
        waterAlignment: waterDays / 7,
        weightChange: Math.round(weightChange * 10) / 10,
        runDistance: Math.round(totalRunDist * 10) / 10,
        mealDays,
        waterDays,
      });
    } catch {} finally {
      setLoading(false);
    }
  };

  return { stats, loading, reload: loadData };
}
