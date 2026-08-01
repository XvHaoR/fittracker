import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { getServices } from '../../src/database/services';
import { Card, Header, ListItem, SectionTitle } from '../../src/shared/components';

export default function SettingsScreen() {
  const router = useRouter();
  const [autoPause, setAutoPause] = useState(true);
  const [units, setUnits] = useState({ weight: 'kg', height: 'cm', distance: 'km' });

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    try {
      const services = getServices();
      const profile = await services.userProfile.ensurePrimaryProfile();
      setUnits({
        weight: profile.units_weight,
        height: profile.units_height,
        distance: profile.units_distance,
      });

      const autoPauseSetting = await services.appSetting.get('running_auto_pause_enabled');
      if (autoPauseSetting !== null) {
        setAutoPause(autoPauseSetting === 'true');
      }
    } catch {
      setAutoPause(true);
    }
  }

  async function toggleAutoPause(value: boolean) {
    setAutoPause(value);
    const services = getServices();
    await services.appSetting.set('running_auto_pause_enabled', value ? 'true' : 'false');
  }

  return (
    <ScrollView style={styles.container}>
      <Header title="应用设置" showBack />
      <View style={styles.content}>
        <SectionTitle>单位</SectionTitle>
        <Card style={styles.unitCard}>
          <View style={styles.unitRow}>
            <Text style={styles.unitLabel}>体重</Text>
            <Text style={styles.unitValue}>{units.weight}</Text>
          </View>
          <View style={styles.unitRow}>
            <Text style={styles.unitLabel}>身高</Text>
            <Text style={styles.unitValue}>{units.height}</Text>
          </View>
          <View style={styles.unitRow}>
            <Text style={styles.unitLabel}>距离</Text>
            <Text style={styles.unitValue}>{units.distance}</Text>
          </View>
        </Card>

        <SectionTitle>跑步</SectionTitle>
        <Card style={styles.toggleCard}>
          <View>
            <Text style={styles.toggleLabel}>自动暂停</Text>
            <Text style={styles.toggleHint}>定位速度过慢时自动暂停统计。</Text>
          </View>
          <Switch
            value={autoPause}
            onValueChange={toggleAutoPause}
            trackColor={{ false: '#CBD5E1', true: '#2563EB' }}
          />
        </Card>

        <SectionTitle>更多</SectionTitle>
        <ListItem
          icon="hardware-chip-outline"
          title="AI 设置"
          subtitle="连接或更换 AI 服务商"
          onPress={() => router.push('/settings/ai')}
        />
        <ListItem
          icon="map-outline"
          title="地图接口"
          subtitle="配置百度地图 API Key 和轨迹接口"
          onPress={() => router.push('/settings/maps')}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 36 },
  unitCard: { marginBottom: 24 },
  unitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  unitLabel: { fontSize: 16, color: '#0F172A' },
  unitValue: { fontSize: 14, color: '#64748B' },
  toggleCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  toggleLabel: { fontSize: 16, fontWeight: '600', color: '#0F172A' },
  toggleHint: { marginTop: 4, fontSize: 13, color: '#64748B' },
});
