import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../src/database/services';
import { Card, Header, InputField, SectionTitle } from '../../src/shared/components';
import { BAIDU_MAP_API_KEY_SETTING } from '../../src/features/running/baiduMap';

export default function MapsSettingsScreen() {
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    const services = getServices();
    const currentValue = await services.appSetting.get(BAIDU_MAP_API_KEY_SETTING);
    setApiKey(currentValue || '');
  }

  async function handleSave() {
    setSaving(true);
    try {
      const services = getServices();
      await services.appSetting.set(BAIDU_MAP_API_KEY_SETTING, apiKey.trim() || null);
      Alert.alert('已保存', '百度地图 API Key 已保存。');
    } catch (error: any) {
      Alert.alert('保存失败', error.message || '请稍后重试。');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.container}>
      <Header title="地图接口" color="#0F172A" showBack />
      <View style={styles.content}>
        <SectionTitle>百度地图</SectionTitle>
        <Card style={styles.card}>
          <InputField
            label="Baidu Map API Key"
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="输入百度地图 AK"
            autoCapitalize="none"
          />
          <Text style={styles.hint}>
            当前先预留百度地图轨迹叠加接口。填入 AK
            后，跑步页会显示接口已就绪，后续可直接接入地图组件或静态图。
          </Text>
          <TouchableOpacity
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            <Text style={styles.saveButtonText}>{saving ? '保存中...' : '保存地图接口'}</Text>
          </TouchableOpacity>
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 20,
    paddingBottom: 32,
  },
  card: {
    marginBottom: 24,
  },
  hint: {
    fontSize: 13,
    lineHeight: 20,
    color: '#64748B',
  },
  saveButton: {
    marginTop: 18,
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
