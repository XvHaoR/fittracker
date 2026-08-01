import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { useState, useCallback } from 'react';
import { getServices } from '../../src/database/services';
import { eachDateBetween, formatLocalDate, getToday, shiftDateStr } from '../../src/shared/utils';
import { resolveNutritionTargets } from '../../src/shared/utils/goals';

export default function SummaryScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    workoutCompletion: 0,
    runCompletion: 0,
    calorieAlignment: 0,
    waterAlignment: 0,
    weightChange: 0,
    runDistance: 0,
    mealDays: 0,
    waterDays: 0,
  });

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) {
        setLoading(false);
        return;
      }
      const todayStr = getToday();
      const weekStartStr = shiftDateStr(todayStr, -6);
      const [runs, weights, goalProfile, workoutRatio] = await Promise.all([
        services.runSession.getHistory(profile.id, 50),
        services.weightEntry.getHistory(profile.id, 14),
        services.goalProfile.getActive(profile.id),
        services.workoutPlan.getWeeklyCompletionRatio(profile.id, weekStartStr, todayStr),
      ]);
      const waterGoal = resolveNutritionTargets(goalProfile).waterGoal;
      const weekRuns = runs.filter((r: any) => {
        const d = formatLocalDate(new Date(r.started_at));
        return d >= weekStartStr && d <= todayStr && r.session_status === 'completed';
      });
      const totalRunDist = weekRuns.reduce((s: number, r: any) => s + (r.distance_km || 0), 0);
      let weightChange = 0;
      if (weights.length >= 2) {
        const latest = weights[0].weight_kg;
        const weekAgoEntry =
          weights.find((w: any) => formatLocalDate(new Date(w.measured_at)) <= weekStartStr) ||
          weights[weights.length - 1];
        weightChange = latest - weekAgoEntry.weight_kg;
      }
      const days = eachDateBetween(weekStartStr, todayStr);
      const dailyResults = await Promise.all(
        days.map(d =>
          Promise.all([
            services.foodEntry.getTotalCaloriesByDate(profile.id, d),
            services.waterEntry.getTotalByDate(profile.id, d),
          ])
        )
      );
      let mealDays = 0,
        waterDays = 0;
      for (const [cal, wt] of dailyResults) {
        if (cal > 0) mealDays++;
        if (wt >= waterGoal) waterDays++;
      }
      setStats({
        workoutCompletion: workoutRatio,
        runCompletion: weekRuns.length / 3,
        calorieAlignment: mealDays / days.length,
        waterAlignment: waterDays / days.length,
        weightChange: Math.round(weightChange * 10) / 10,
        runDistance: Math.round(totalRunDist * 10) / 10,
        mealDays,
        waterDays,
      });
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const now = new Date();
  const weekStartStr = shiftDateStr(getToday(), -6);
  const weekLabel = `${new Date(weekStartStr + 'T00:00:00').toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })} - ${now.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}`;

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#8B5CF6" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.title}>周报</Text>
      </View>
      <View style={styles.content}>
        <Text style={styles.weekLabel}>{weekLabel}</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Ionicons name="fitness" size={24} color="#10B981" />
            <Text style={styles.statValue}>{Math.round(stats.workoutCompletion * 100)}%</Text>
            <Text style={styles.statLabel}>训练完成</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="walk" size={24} color="#3B82F6" />
            <Text style={styles.statValue}>
              {Math.round(Math.min(stats.runCompletion, 1) * 100)}%
            </Text>
            <Text style={styles.statLabel}>跑步完成</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="restaurant" size={24} color="#F59E0B" />
            <Text style={styles.statValue}>{Math.round(stats.calorieAlignment * 100)}%</Text>
            <Text style={styles.statLabel}>饮食达标</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="water" size={24} color="#8B5CF6" />
            <Text style={styles.statValue}>{Math.round(stats.waterAlignment * 100)}%</Text>
            <Text style={styles.statLabel}>饮水达标</Text>
          </View>
        </View>
        <View style={styles.changeCard}>
          <View style={styles.changeRow}>
            <Ionicons name="scale" size={24} color="#6B7280" />
            <View style={styles.changeInfo}>
              <Text style={styles.changeLabel}>体重变化</Text>
              <Text
                style={[
                  styles.changeValue,
                  stats.weightChange < 0 ? styles.negative : styles.positive,
                ]}
              >
                {stats.weightChange > 0 ? '+' : ''}
                {stats.weightChange} kg
              </Text>
            </View>
          </View>
          <View style={styles.changeRow}>
            <Ionicons name="map" size={24} color="#6B7280" />
            <View style={styles.changeInfo}>
              <Text style={styles.changeLabel}>跑步总距离</Text>
              <Text style={styles.changeValue}>{stats.runDistance} 公里</Text>
            </View>
          </View>
        </View>
        <Text style={styles.sectionTitle}>洞察</Text>
        {stats.calorieAlignment >= 0.7 && (
          <View style={styles.insightCard}>
            <Ionicons name="bulb" size={20} color="#F59E0B" />
            <Text style={styles.insightText}>
              本周饮食记录很稳定！你有 {stats.mealDays} 天记录了饮食。
            </Text>
          </View>
        )}
        {stats.waterAlignment < 0.5 && (
          <View style={styles.insightCard}>
            <Ionicons name="bulb" size={20} color="#F59E0B" />
            <Text style={styles.insightText}>
              建议增加饮水量。本周你只有 {Math.round(stats.waterAlignment * 7)} 天达到了饮水目标。
            </Text>
          </View>
        )}
        {stats.runDistance > 0 && (
          <View style={styles.insightCard}>
            <Ionicons name="bulb" size={20} color="#F59E0B" />
            <Text style={styles.insightText}>本周你跑了 {stats.runDistance} 公里，继续保持！</Text>
          </View>
        )}
        {stats.weightChange < 0 && (
          <View style={styles.insightCard}>
            <Ionicons name="bulb" size={20} color="#F59E0B" />
            <Text style={styles.insightText}>
              体重下降了 {Math.abs(stats.weightChange)} kg，进展不错！
            </Text>
          </View>
        )}
        {stats.mealDays === 0 && stats.runDistance === 0 && (
          <View style={styles.insightCard}>
            <Ionicons name="bulb" size={20} color="#F59E0B" />
            <Text style={styles.insightText}>开始记录饮食和跑步，获取个性化洞察！</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#8B5CF6',
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: { marginRight: 16 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF' },
  content: { padding: 20 },
  weekLabel: { fontSize: 16, color: '#6B7280', textAlign: 'center', marginBottom: 20 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  statCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    width: '48%',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  statValue: { fontSize: 28, fontWeight: 'bold', color: '#1F2937', marginTop: 8 },
  statLabel: { fontSize: 14, color: '#6B7280', marginTop: 4 },
  changeCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  changeInfo: {
    marginLeft: 12,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  changeLabel: { fontSize: 14, color: '#6B7280' },
  changeValue: { fontSize: 18, fontWeight: '600', color: '#1F2937' },
  negative: { color: '#10B981' },
  positive: { color: '#EF4444' },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#1F2937', marginBottom: 16 },
  insightCard: {
    backgroundColor: '#FFFBEB',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  insightText: { flex: 1, fontSize: 14, color: '#92400E', marginLeft: 12, lineHeight: 20 },
});
