import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert } from 'react-native';
import { getServices } from '../../database/services';
import { getToday } from '../../shared/utils';
import { WaterEntry } from '../../shared/types/database';

export function useWaterTracking() {
  const [totalToday, setTotalToday] = useState(0);
  const [history, setHistory] = useState<WaterEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) { setLoading(false); return; }
      const today = getToday();
      const [total, entries] = await Promise.all([
        services.waterEntry.getTotalByDate(profile.id, today),
        services.waterEntry.getByDate(profile.id, today),
      ]);
      setTotalToday(total);
      setHistory(entries);
    } catch {} finally {
      setLoading(false);
    }
  };

  const addWater = async (amount: number) => {
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) return;
      await services.waterEntry.create({
        user_id: profile.id,
        logged_at: new Date().toISOString(),
        amount_ml: amount,
        source_type: 'user',
        note: null,
      });
      loadData();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const deleteEntry = async (id: string) => {
    Alert.alert('Delete Entry', 'Remove this water entry?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        const services = getServices();
        await services.waterEntry.delete(id);
        loadData();
      }},
    ]);
  };

  return { totalToday, history, loading, addWater, deleteEntry, reload: loadData };
}
