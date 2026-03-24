import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert } from 'react-native';
import { getServices } from '../../database/services';
import { WeightEntry } from '../../shared/types/database';

export function useWeightTracking() {
  const [latestWeight, setLatestWeight] = useState<WeightEntry | null>(null);
  const [history, setHistory] = useState<WeightEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) { setLoading(false); return; }
      const [latest, hist] = await Promise.all([
        services.weightEntry.getLatest(profile.id),
        services.weightEntry.getHistory(profile.id, 30),
      ]);
      setLatestWeight(latest);
      setHistory(hist);
    } catch {} finally {
      setLoading(false);
    }
  };

  const logWeight = async (weightKg: number, note?: string) => {
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) return;
      await services.weightEntry.create({
        user_id: profile.id,
        measured_at: new Date().toISOString(),
        weight_kg: weightKg,
        source_type: 'user',
        note: note || null,
      });
      loadData();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const deleteEntry = async (id: string) => {
    Alert.alert('Delete Entry', 'Remove this weight entry?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        const services = getServices();
        await services.weightEntry.delete(id);
        loadData();
      }},
    ]);
  };

  return { latestWeight, history, loading, logWeight, deleteEntry, reload: loadData };
}
