import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../database/services';

export function useAI() {
  const [settings, setSettings] = useState<{ baseUrl: string; modelName: string } | null>(null);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const [s, key] = await Promise.all([
        services.ai.getSettings(),
        services.ai.getApiKey(),
      ]);
      setSettings(s);
      setHasApiKey(!!key);
    } catch {} finally {
      setLoading(false);
    }
  };

  const testConnection = async (): Promise<boolean> => {
    try {
      const services = getServices();
      return await services.ai.testConnection();
    } catch {
      return false;
    }
  };

  const saveSettings = async (provider: string, baseUrl: string, modelName: string, apiKey?: string) => {
    const services = getServices();
    await services.ai.saveSettings({ provider: provider as any, baseUrl, modelName });
    if (apiKey) await services.ai.saveApiKey(apiKey);
    loadData();
  };

  const generatePlan = async () => {
    const services = getServices();
    const profile = await services.userProfile.getFirst();
    const goal = profile ? await services.goalProfile.getActive(profile.id) : null;
    if (!profile || !goal) throw new Error('Profile or goal not found');

    const request = {
      userProfile: profile,
      goalProfile: goal,
      recentEvents: [],
      weeklySummaries: [],
      currentPlan: null,
      durationDays: 7,
    };

    return await services.ai.generatePlan(request);
  };

  return { settings, hasApiKey, loading, testConnection, saveSettings, generatePlan, reload: loadData };
}
