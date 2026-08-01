import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert } from 'react-native';
import { getServices } from '../../database/services';

export function useProfile() {
  const [profile, setProfile] = useState<any>(null);
  const [goal, setGoal] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const p = await services.userProfile.getFirst();
      setProfile(p);
      if (p) {
        const g = await services.goalProfile.getActive(p.id);
        setGoal(g);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = async (data: any) => {
    if (!profile) return;
    try {
      const services = getServices();
      await services.userProfile.update(profile.id, data);
      loadData();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const updateGoal = async (goalData: any) => {
    if (!profile) return;
    try {
      const services = getServices();
      if (goal) await services.goalProfile.deactivate(goal.id);
      await services.goalProfile.create({
        user_id: profile.id,
        ...goalData,
        is_active: 1,
      });
      loadData();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  return { profile, goal, loading, updateProfile, updateGoal, reload: loadData };
}

function num(value: string | number | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim()) {
    const n = Number.parseFloat(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export async function completeOnboarding(data: {
  nickname: string;
  sex?: string;
  birthYear?: string | number;
  height?: string | number;
  weight?: string | number;
  waist?: string | number;
  bodyFat?: string | number;
  goalType: string;
  targetWeight?: string | number;
  trainingDays?: number;
  equipment?: string;
  aiBaseUrl?: string;
  aiModelName?: string;
  aiApiKey?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const services = getServices();
    const now = new Date().toISOString();

    const profile = await services.userProfile.create({
      nickname: data.nickname || null,
      sex: data.sex || null,
      birth_year: num(data.birthYear),
      height_cm: num(data.height),
      training_level:
        (data.trainingDays || 0) >= 5
          ? 'advanced'
          : (data.trainingDays || 0) >= 4
            ? 'intermediate'
            : 'beginner',
      preferred_training_types: null,
      equipment_access: data.equipment || null,
      injury_notes: null,
      schedule_constraints: data.trainingDays ? `${data.trainingDays} 天/周` : null,
      units_weight: 'kg',
      units_height: 'cm',
      units_distance: 'km',
    });

    await services.bodyBaseline.create({
      user_id: profile.id,
      weight_kg: num(data.weight),
      waist_cm: num(data.waist),
      chest_cm: null,
      hip_cm: null,
      arm_cm: null,
      thigh_cm: null,
      body_fat_pct: num(data.bodyFat),
      resting_heart_rate: null,
      notes: null,
    });

    await services.goalProfile.create({
      user_id: profile.id,
      goal_type: data.goalType as any,
      target_weight_kg: num(data.targetWeight),
      weekly_weight_change_target:
        data.goalType === 'fat_loss' ? -0.5 : data.goalType === 'muscle_gain' ? 0.25 : null,
      target_date: null,
      target_calorie_strategy: null,
      target_protein_g: null,
      target_water_ml: 2500,
      notes: null,
      is_active: 1,
    });

    const initialWeight = num(data.weight);
    if (initialWeight && initialWeight > 0) {
      await services.weightEntry.create({
        user_id: profile.id,
        measured_at: now,
        weight_kg: initialWeight,
        source_type: 'user',
        note: '初始体重',
      });
    }

    if (data.aiBaseUrl && data.aiModelName) {
      const providerMap: Record<string, string> = {
        'https://api.moonshot.cn/v1': 'kimi',
        'https://openrouter.ai/api/v1': 'mimo',
        'https://api.minimaxi.com/v1': 'minimax',
      };
      const provider = providerMap[data.aiBaseUrl] || 'kimi';
      await services.ai.saveSettings({
        provider: provider as any,
        baseUrl: data.aiBaseUrl,
        modelName: data.aiModelName,
      });
    }
    if (data.aiApiKey) {
      await services.ai.saveApiKey(data.aiApiKey);
    }

    return { success: true };
  } catch (e: any) {
    return { success: false, error: e?.message || String(e) };
  }
}
