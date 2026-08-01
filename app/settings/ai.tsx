import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../src/database/services';
import { PROVIDERS, AIProvider } from '../../src/database/services/aiService';
import { Button, Card, Header, InputField, SectionTitle } from '../../src/shared/components';

export default function AISettingsScreen() {
  const [selectedProvider, setSelectedProvider] = useState<AIProvider>('kimi');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [modelName, setModelName] = useState('');
  const [connectionStatus, setConnectionStatus] = useState<
    'idle' | 'testing' | 'success' | 'error'
  >('idle');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const services = getServices();
      const [settings, currentKey] = await Promise.all([
        services.ai.getSettings(),
        services.ai.getApiKey(),
      ]);

      if (settings) {
        setSelectedProvider(settings.provider || 'kimi');
        setBaseUrl(settings.baseUrl);
        setModelName(settings.modelName);
      } else {
        setBaseUrl(PROVIDERS[selectedProvider].baseUrl);
        setModelName(PROVIDERS[selectedProvider].model);
      }
      if (currentKey) {
        setApiKey(currentKey);
      }
    } catch {
      setConnectionStatus('idle');
    }
  }, [selectedProvider]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  function handleSelectProvider(provider: AIProvider) {
    setSelectedProvider(provider);
    setConnectionStatus('idle');
    setConnectionError(null);
    setBaseUrl(PROVIDERS[provider].baseUrl);
    setModelName(PROVIDERS[provider].model);
  }

  async function testConnection() {
    setConnectionStatus('testing');
    setConnectionError(null);
    try {
      const services = getServices();
      await services.ai.saveSettings({
        provider: selectedProvider,
        baseUrl: baseUrl.trim(),
        modelName: modelName.trim(),
      });
      if (apiKey) {
        await services.ai.saveApiKey(apiKey);
      }
      const result = await services.ai.testConnection();
      setConnectionStatus(result.ok ? 'success' : 'error');
      if (!result.ok) {
        setConnectionError(result.error || null);
      }
    } catch (error: any) {
      setConnectionStatus('error');
      setConnectionError(error?.message || '连接失败。');
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const services = getServices();
      await services.ai.saveSettings({
        provider: selectedProvider,
        baseUrl: baseUrl.trim(),
        modelName: modelName.trim(),
      });
      if (apiKey) {
        await services.ai.saveApiKey(apiKey);
      }
      Alert.alert('AI 设置已保存', '不影响基础记录功能，之后生成计划时会自动优先使用 AI。');
    } catch (error: any) {
      Alert.alert('保存失败', error.message || '请稍后重试。');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.container}>
      <Header title="AI 设置" showBack />
      <View style={styles.content}>
        <Card style={styles.infoCard}>
          <Ionicons name="information-circle" size={22} color="#2563EB" />
          <Text style={styles.infoText}>
            AI 是增强能力，不再是首次使用的前置条件。未配置时仍然可以记录数据并生成本地 starter
            plan。
          </Text>
        </Card>

        <SectionTitle>选择服务商</SectionTitle>
        {(Object.entries(PROVIDERS) as [AIProvider, (typeof PROVIDERS)['kimi']][]).map(
          ([key, provider]) => (
            <TouchableOpacity
              key={key}
              style={[styles.providerCard, selectedProvider === key && styles.providerCardSelected]}
              onPress={() => handleSelectProvider(key)}
            >
              <View style={styles.providerHeader}>
                <Text
                  style={[
                    styles.providerName,
                    selectedProvider === key && styles.providerNameSelected,
                  ]}
                >
                  {provider.name}
                </Text>
                {selectedProvider === key ? (
                  <Ionicons name="checkmark-circle" size={22} color="#2563EB" />
                ) : null}
              </View>
              <Text style={styles.providerModel}>模型：{provider.model}</Text>
              <View style={styles.tagsRow}>
                <View
                  style={[
                    styles.tag,
                    provider.supportsImage ? styles.tagSuccess : styles.tagNeutral,
                  ]}
                >
                  <Text style={styles.tagText}>
                    {provider.supportsImage ? '支持图片识别' : '仅文本能力'}
                  </Text>
                </View>
                <View style={styles.tag}>
                  <Text style={styles.tagText}>OpenAI 兼容接口</Text>
                </View>
              </View>
            </TouchableOpacity>
          )
        )}

        <SectionTitle style={styles.sectionSpacing}>模型与接口</SectionTitle>
        <InputField
          label="模型名称"
          value={modelName}
          onChangeText={setModelName}
          placeholder="例如：kimi-k2.6"
          autoCapitalize="none"
        />
        <InputField
          label="Base URL"
          value={baseUrl}
          onChangeText={setBaseUrl}
          placeholder="https://api.moonshot.cn/v1"
          autoCapitalize="none"
        />

        <SectionTitle style={styles.sectionSpacing}>API Key</SectionTitle>
        <InputField
          label={`${PROVIDERS[selectedProvider].name} API Key`}
          value={apiKey}
          onChangeText={setApiKey}
          placeholder="输入 API Key"
          secureTextEntry
          autoCapitalize="none"
        />

        <Button
          title={connectionStatus === 'testing' ? '测试中...' : '测试连接'}
          icon="wifi"
          variant="outline"
          onPress={testConnection}
          disabled={connectionStatus === 'testing'}
          style={styles.testButton}
        />

        {connectionStatus === 'success' ? (
          <Card style={styles.statusSuccess}>
            <Ionicons name="checkmark-circle" size={20} color="#16A34A" />
            <Text style={styles.statusText}>连接成功，可以开始使用 AI 计划和图片分析。</Text>
          </Card>
        ) : null}

        {connectionStatus === 'error' ? (
          <Card style={styles.statusError}>
            <Ionicons name="close-circle" size={20} color="#DC2626" />
            <Text style={styles.statusText}>
              {connectionError || '连接失败，请检查 Key、网络和服务商地址。'}
            </Text>
          </Card>
        ) : null}

        <Button
          title={saving ? '保存中...' : '保存设置'}
          onPress={handleSave}
          disabled={saving}
          style={styles.saveButton}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 36 },
  infoCard: {
    backgroundColor: '#EFF6FF',
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  infoText: { flex: 1, marginLeft: 10, fontSize: 14, lineHeight: 20, color: '#1D4ED8' },
  providerCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  providerCardSelected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  providerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  providerName: { fontSize: 17, fontWeight: '600', color: '#0F172A' },
  providerNameSelected: { color: '#2563EB' },
  providerModel: { marginTop: 6, fontSize: 13, color: '#64748B' },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#E2E8F0' },
  tagSuccess: { backgroundColor: '#DCFCE7' },
  tagNeutral: { backgroundColor: '#FEF3C7' },
  tagText: { fontSize: 12, color: '#334155' },
  sectionSpacing: { marginTop: 14 },
  testButton: { marginBottom: 16 },
  statusSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    marginBottom: 12,
  },
  statusError: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    marginBottom: 12,
  },
  statusText: { flex: 1, marginLeft: 10, fontSize: 14, color: '#334155' },
  saveButton: { marginTop: 8 },
});
