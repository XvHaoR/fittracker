import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../database/services';
import { BodyMeasurementEntry } from '../../shared/types/database';

export function useBodyMeasurements() {
  const [latest, setLatest] = useState<BodyMeasurementEntry | null>(null);
  const [history, setHistory] = useState<BodyMeasurementEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) { setLoading(false); return; }
      const [l, h] = await Promise.all([
        services.bodyMeasurement.getLatest(profile.id),
        services.bodyMeasurement.getHistory(profile.id, 30),
      ]);
      setLatest(l);
      setHistory(h);
    } catch {} finally {
      setLoading(false);
    }
  };

  const logMeasurement = async (data: Partial<BodyMeasurementEntry>) => {
    const services = getServices();
    const profile = await services.userProfile.getFirst();
    if (!profile) return;
    await services.bodyMeasurement.create({
      user_id: profile.id,
      measured_at: new Date().toISOString(),
      waist_cm: data.waist_cm || null,
      chest_cm: data.chest_cm || null,
      hip_cm: data.hip_cm || null,
      arm_cm: data.arm_cm || null,
      thigh_cm: data.thigh_cm || null,
      calf_cm: data.calf_cm || null,
      neck_cm: data.neck_cm || null,
      body_fat_pct: data.body_fat_pct || null,
      source_type: 'user',
      note: data.note || null,
    });
    loadData();
  };

  return { latest, history, loading, logMeasurement, reload: loadData };
}
