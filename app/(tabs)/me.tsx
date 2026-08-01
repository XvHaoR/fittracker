import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { getServices } from '../../src/database/services';

export default function MeScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [goal, setGoal] = useState<any>(null);
  const [workoutPlanCount, setWorkoutPlanCount] = useState(0);
  const [runCount, setRunCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    setLoading(true);
    try {
      const services = getServices();
      const nextProfile = await services.userProfile.ensurePrimaryProfile();
      const [nextGoal, runs, activePlan] = await Promise.all([
        services.goalProfile.getActive(nextProfile.id),
        services.runSession.getHistory(nextProfile.id, 100),
        services.workoutPlan.getActive(nextProfile.id),
      ]);

      setProfile(nextProfile);
      setGoal(nextGoal);
      setRunCount(runs.filter((run: any) => run.session_status === 'completed').length);
      setWorkoutPlanCount(activePlan ? 1 : 0);
    } finally {
      setLoading(false);
    }
  }

  const menuItems = [
    {
      title: '个人资料',
      icon: 'person-outline',
      screen: '/profile',
      subtitle: '身体信息、训练背景、伤病和时间安排',
    },
    {
      title: '目标设置',
      icon: 'flag-outline',
      screen: '/profile/goals',
      subtitle: '减脂、增肌、耐力与营养目标',
    },
    {
      title: 'AI 设置',
      icon: 'hardware-chip-outline',
      screen: '/settings/ai',
      subtitle: '连接 AI 教练和图片识别能力',
    },
    {
      title: '每周总结',
      icon: 'analytics-outline',
      screen: '/profile/summary',
      subtitle: '查看最近一周的训练和记录趋势',
    },
    {
      title: '应用设置',
      icon: 'settings-outline',
      screen: '/settings',
      subtitle: '单位、跑步选项和更多设置',
    },
  ];

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={42} color="#FFFFFF" />
        </View>
        <Text style={styles.name}>{profile?.nickname || '本地用户'}</Text>
        <Text style={styles.subtitle}>
          {profile?.training_level ? `训练水平：${profile.training_level}` : '训练水平：beginner'}
        </Text>
      </View>

      <View style={styles.content}>
        <View style={styles.statsRow}>
          <StatCard value={workoutPlanCount} label="当前计划" />
          <StatCard value={runCount} label="完成跑步" />
          <StatCard value={goal ? '已设置' : '未设置'} label="目标状态" />
        </View>

        {menuItems.map(item => (
          <TouchableOpacity
            key={item.title}
            style={styles.menuItem}
            onPress={() => router.push(item.screen as any)}
          >
            <View style={styles.menuIcon}>
              <Ionicons name={item.icon as any} size={22} color="#2563EB" />
            </View>
            <View style={styles.menuInfo}>
              <Text style={styles.menuTitle}>{item.title}</Text>
              <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

function StatCard({ value, label }: { value: string | number; label: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { padding: 20, paddingTop: 60, backgroundColor: '#0F172A', alignItems: 'center' },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  name: { fontSize: 24, fontWeight: '700', color: '#FFFFFF' },
  subtitle: { marginTop: 6, fontSize: 15, color: '#CBD5E1' },
  content: { padding: 20 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  statCard: {
    width: '31%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  statValue: { fontSize: 22, fontWeight: '700', color: '#2563EB' },
  statLabel: { marginTop: 6, fontSize: 12, color: '#64748B' },
  menuItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  menuIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuInfo: { flex: 1, marginLeft: 14 },
  menuTitle: { fontSize: 16, fontWeight: '600', color: '#0F172A' },
  menuSubtitle: { marginTop: 4, fontSize: 13, lineHeight: 18, color: '#64748B' },
});
