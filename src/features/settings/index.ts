import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert } from 'react-native';
import { getServices } from '../../database/services';
import { getToday, addDays } from '../../shared/utils';

export function useSettings() {
  const [autoPause, setAutoPause] = useState(true);
  const [aiSettings, setAiSettings] = useState<{ baseUrl: string; modelName: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const [ap, ai] = await Promise.all([
        services.appSetting.get('running_auto_pause_enabled'),
        services.ai.getSettings(),
      ]);
      if (ap !== null) setAutoPause(ap === 'true');
      setAiSettings(ai);
    } catch {} finally {
      setLoading(false);
    }
  };

  const toggleAutoPause = async (value: boolean) => {
    setAutoPause(value);
    const services = getServices();
    await services.appSetting.set('running_auto_pause_enabled', value ? 'true' : 'false');
  };

  const saveAISettings = async (provider: string, baseUrl: string, modelName: string, apiKey?: string) => {
    try {
      const services = getServices();
      await services.ai.saveSettings({ provider: provider as any, baseUrl, modelName });
      if (apiKey) await services.ai.saveApiKey(apiKey);
      setAiSettings({ baseUrl, modelName });
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const testAIConnection = async (): Promise<boolean> => {
    try {
      const services = getServices();
      return await services.ai.testConnection();
    } catch {
      return false;
    }
  };

  return { autoPause, aiSettings, loading, toggleAutoPause, saveAISettings, testAIConnection, reload: loadData };
}
