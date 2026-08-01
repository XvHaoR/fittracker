import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../src/database/services';
import { getToday, startOfWeekDateStr } from '../../src/shared/utils';
import {
  computeE1RM,
  computeExerciseSummaries,
  computeStreak,
  parseReps,
  suggestProgressiveOverload,
  sumVolumeForPeriod,
  weeklyVolumeSeries,
} from '../../src/shared/stats';
import { PerformanceRow } from '../../src/shared/stats/types';
import { BarChart, LineChart } from '../../src/shared/components/Charts';
import { EmptyState } from '../../src/shared/components';

export default function StatsScreen() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<PerformanceRow[]>([]);
  const [streak, setStreak] = useState(0);
  const [selectedName, setSelectedName] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.ensurePrimaryProfile();
      const [performances, activeDates] = await Promise.all([
        services.exerciseStats.getAllPerformances(profile.id),
        services.exerciseStats.getActiveDates(profile.id),
      ]);
      setRows(performances);
      setStreak(computeStreak(activeDates, getToday()));
    } finally {
      setLoading(false);
    }
  }

  const today = getToday();
  const weekStart = startOfWeekDateStr(today);
  const monthStart = `${today.slice(0, 8)}01`;

  const summaries = useMemo(() => {
    const list = computeExerciseSummaries(rows);
    return list.sort((a, b) => (b.lastLoggedDate || '').localeCompare(a.lastLoggedDate || ''));
  }, [rows]);

  const weekVolume = useMemo(
    () => sumVolumeForPeriod(rows, weekStart, today),
    [rows, weekStart, today]
  );
  const monthVolume = useMemo(
    () => sumVolumeForPeriod(rows, monthStart, today),
    [rows, monthStart, today]
  );
  const prCount = useMemo(
    () => summaries.filter(s => s.bestWeight || s.bestE1RM).length,
    [summaries]
  );
  const weekBars = useMemo(() => {
    const series = weeklyVolumeSeries(rows, today, 8);
    return series.map(point => ({ label: point.label, value: point.volume }));
  }, [rows, today]);

  const selectedSummary = useMemo(
    () => summaries.find(s => s.name === selectedName) ?? null,
    [summaries, selectedName]
  );
  const selectedHistory = useMemo(
    () => rows.filter(r => r.name === selectedName),
    [rows, selectedName]
  );
  const selectedE1RMPoints = useMemo(() => {
    const points: { label: string; value: number }[] = [];
    for (const row of selectedHistory) {
      const reps = parseReps(row.repsText);
      const e1rm = row.weightKg && reps ? computeE1RM(row.weightKg, reps) : null;
      if (e1rm !== null) {
        points.push({ label: shortDate(row.completedDate), value: e1rm });
      }
    }
    return points;
  }, [selectedHistory]);
  const selectedBars = useMemo(
    () =>
      weeklyVolumeSeries(selectedHistory, today, 8).map(point => ({
        label: point.label,
        value: point.volume,
      })),
    [selectedHistory, today]
  );
  const overloadSuggestion = useMemo(() => {
    const last = selectedHistory[selectedHistory.length - 1];
    if (!last) {
      return null;
    }
    return suggestProgressiveOverload({
      name: last.name,
      previousWeightKg: last.weightKg,
      previousReps: parseReps(last.repsText),
      plannedRepsText: last.repsText,
    });
  }, [selectedHistory]);

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#8B5CF6" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView>
        <View style={styles.header}>
          <Text style={styles.title}>统计</Text>
          <Text style={styles.subtitle}>e1RM、个人纪录与训练容量，全部根据你的打卡自动计算。</Text>
        </View>

        {rows.length === 0 ? (
          <View style={styles.content}>
            <EmptyState icon="stats-chart-outline" message="还没有训练记录" />
            <Text style={styles.emptyHint}>
              完成一次力量训练后，这里会自动出现容量、PR 和 e1RM 趋势。
            </Text>
          </View>
        ) : (
          <View style={styles.content}>
            <View style={styles.metricGrid}>
              <MetricCard
                value={formatVolume(weekVolume)}
                label="本周容量 kg"
                color="#2563EB"
                icon="barbell-outline"
              />
              <MetricCard
                value={formatVolume(monthVolume)}
                label="本月容量 kg"
                color="#10B981"
                icon="calendar-outline"
              />
              <MetricCard
                value={String(prCount)}
                label="记录动作数"
                color="#8B5CF6"
                icon="trophy-outline"
              />
              <MetricCard
                value={`${streak} 天`}
                label="连续坚持"
                color="#F59E0B"
                icon="flame-outline"
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>近 8 周训练容量</Text>
              <View style={styles.card}>
                <BarChart data={weekBars} />
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>动作个人纪录</Text>
              {summaries.map(summary => (
                <TouchableOpacity
                  key={summary.name}
                  style={styles.exerciseCard}
                  onPress={() => setSelectedName(summary.name)}
                >
                  <View style={styles.exerciseIcon}>
                    <Ionicons name="barbell-outline" size={18} color="#2563EB" />
                  </View>
                  <View style={styles.exerciseInfo}>
                    <Text style={styles.exerciseName}>{summary.name}</Text>
                    <Text style={styles.exerciseMeta}>
                      {summary.bestWeight
                        ? `最佳重量 ${formatKg(summary.bestWeight.weight)} × ${summary.bestWeight.reps} 次`
                        : '暂无重量记录'}
                      {summary.bestE1RM ? ` · e1RM ${formatKg(summary.bestE1RM.e1rm)}` : ''}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      <Modal
        visible={Boolean(selectedName)}
        animationType="slide"
        onRequestClose={() => setSelectedName(null)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setSelectedName(null)}>
              <Text style={styles.modalClose}>关闭</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{selectedName}</Text>
            <View style={styles.modalSpacer} />
          </View>

          <ScrollView style={styles.modalContent}>
            {selectedSummary && (
              <View style={styles.prGrid}>
                <PRCard
                  label="最佳重量"
                  value={
                    selectedSummary.bestWeight
                      ? `${formatKg(selectedSummary.bestWeight.weight)} × ${selectedSummary.bestWeight.reps} 次`
                      : '--'
                  }
                />
                <PRCard
                  label="预估 1RM"
                  value={selectedSummary.bestE1RM ? formatKg(selectedSummary.bestE1RM.e1rm) : '--'}
                />
                <PRCard
                  label="单次最大容量"
                  value={
                    selectedSummary.bestVolume
                      ? formatVolume(selectedSummary.bestVolume.volume)
                      : '--'
                  }
                />
              </View>
            )}

            {overloadSuggestion && (
              <View style={styles.suggestionCard}>
                <Ionicons name="trending-up" size={20} color="#10B981" />
                <Text style={styles.suggestionText}>{overloadSuggestion.reason}</Text>
              </View>
            )}

            <Text style={styles.chartTitle}>e1RM 趋势</Text>
            <View style={styles.card}>
              <LineChart
                values={selectedE1RMPoints.map(p => p.value)}
                labels={selectedE1RMPoints.map(p => p.label)}
              />
            </View>

            <Text style={styles.chartTitle}>近 8 周容量</Text>
            <View style={styles.card}>
              <BarChart data={selectedBars} color="#8B5CF6" />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function MetricCard({
  value,
  label,
  color,
  icon,
}: {
  value: string;
  label: string;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={styles.metricCard}>
      <Ionicons name={icon} size={22} color={color} />
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function PRCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.prCard}>
      <Text style={styles.prLabel}>{label}</Text>
      <Text style={styles.prValue}>{value}</Text>
    </View>
  );
}

function shortDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number);
  return `${m}/${d}`;
}

function formatKg(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function formatVolume(value: number): string {
  if (value >= 10000) {
    return `${Math.round(value / 1000)}k`;
  }
  return String(Math.round(value));
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 24,
    backgroundColor: '#0F172A',
  },
  title: { fontSize: 28, fontWeight: '700', color: '#FFFFFF' },
  subtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: '#CBD5E1',
  },
  content: { padding: 20 },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  metricCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  metricValue: { fontSize: 24, fontWeight: '700', marginTop: 8 },
  metricLabel: { marginTop: 6, fontSize: 13, color: '#64748B' },
  section: { marginTop: 22 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  exerciseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  exerciseIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  exerciseInfo: { flex: 1 },
  exerciseName: { fontSize: 16, fontWeight: '600', color: '#0F172A' },
  exerciseMeta: { marginTop: 4, fontSize: 13, color: '#64748B' },
  emptyHint: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 20,
    color: '#94A3B8',
    textAlign: 'center',
  },
  modalContainer: { flex: 1, backgroundColor: '#F8FAFC' },
  modalHeader: {
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalClose: { fontSize: 16, fontWeight: '600', color: '#2563EB' },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  modalSpacer: { width: 32 },
  modalContent: { padding: 20, paddingBottom: 40 },
  prGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  prCard: {
    width: '31%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
  },
  prLabel: { fontSize: 12, color: '#64748B' },
  prValue: { marginTop: 6, fontSize: 15, fontWeight: '700', color: '#0F172A', textAlign: 'center' },
  suggestionCard: {
    marginTop: 16,
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  suggestionText: { flex: 1, marginLeft: 8, fontSize: 13, lineHeight: 20, color: '#065F46' },
  chartTitle: {
    marginTop: 22,
    marginBottom: 10,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
});
