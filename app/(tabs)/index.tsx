import { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { getServices } from '../../src/database/services';
import { resolveNutritionTargets } from '../../src/shared/utils/goals';
import { getToday } from '../../src/shared/utils';
import { computeStreak } from '../../src/shared/stats/streak';
import { NumericWheel } from '../../src/shared/components/InputControls';

interface HomeState {
  profile: any;
  goal: any;
  baseline: any;
  todayPlan: any;
  calories: number;
  water: number;
  weight: number | null;
  workoutCount: number;
  aiReady: boolean;
  streak: number;
}

export default function HomeScreen() {
  const router = useRouter();
  const [state, setState] = useState<HomeState>({
    profile: null,
    goal: null,
    baseline: null,
    todayPlan: null,
    calories: 0,
    water: 0,
    weight: null,
    workoutCount: 0,
    aiReady: false,
    streak: 0,
  });
  const [loading, setLoading] = useState(true);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [weightValue, setWeightValue] = useState(0);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    setLoading(true);
    try {
      const services = getServices();
      const today = getToday();
      const profile = await services.userProfile.ensurePrimaryProfile();

      const [
        goal,
        baseline,
        calories,
        water,
        latestWeight,
        activePlan,
        workoutCount,
        aiSettings,
        apiKey,
        activeDates,
      ] = await Promise.all([
        services.goalProfile.getActive(profile.id),
        services.bodyBaseline.getLatest(profile.id),
        services.foodEntry.getTotalCaloriesByDate(profile.id, today),
        services.waterEntry.getTotalByDate(profile.id, today),
        services.weightEntry.getLatest(profile.id),
        services.workoutPlan.getActive(profile.id),
        services.getWorkoutCompletionCount(profile.id, today),
        services.ai.getSettings(),
        services.ai.getApiKey(),
        services.exerciseStats.getActiveDates(profile.id),
      ]);

      const todayPlan = activePlan
        ? await services.workoutPlan.getDayPlan(activePlan.id, today)
        : null;

      setState({
        profile,
        goal,
        baseline,
        todayPlan,
        calories,
        water,
        weight: latestWeight?.weight_kg ?? baseline?.weight_kg ?? null,
        workoutCount,
        aiReady: Boolean(aiSettings && apiKey),
        streak: computeStreak(activeDates, today),
      });
    } catch {
      setState(current => ({ ...current, todayPlan: null }));
    } finally {
      setLoading(false);
    }
  }

  async function handleLogWeight() {
    if (weightValue <= 0 || !state.profile) {
      return;
    }

    const services = getServices();
    await services.weightEntry.create({
      user_id: state.profile.id,
      measured_at: new Date().toISOString(),
      weight_kg: weightValue,
      source_type: 'user',
      note: null,
    });

    setShowWeightModal(false);
    setWeightValue(0);
    loadData();
  }

  const greeting = getGreeting();
  const nutrition = resolveNutritionTargets(state.goal);
  const calorieGoal = nutrition.calorieGoal;
  const waterGoal = nutrition.waterGoal;
  const hasBodyProfile = Boolean(
    state.profile?.height_cm ||
    state.profile?.training_level ||
    state.baseline?.weight_kg ||
    state.baseline?.waist_cm ||
    state.baseline?.body_fat_pct
  );

  const setupItems = [
    {
      key: 'body',
      title: '完善身体信息',
      description: hasBodyProfile
        ? '基础资料已建立，可随时更新。'
        : '补充身高、体重、腰围和训练背景，建议先完成。',
      ready: hasBodyProfile,
      icon: 'person-circle-outline' as const,
      actionLabel: hasBodyProfile ? '查看资料' : '录入资料',
      route: '/profile',
    },
    {
      key: 'goal',
      title: '设置训练目标',
      description: state.goal
        ? describeGoal(state.goal.goal_type)
        : '减脂、增肌、耐力等目标会直接影响计划策略。',
      ready: Boolean(state.goal),
      icon: 'flag-outline' as const,
      actionLabel: state.goal ? '调整目标' : '设置目标',
      route: '/profile/goals',
    },
    {
      key: 'ai',
      title: '连接 AI 教练',
      description: state.aiReady
        ? 'AI 已连接，可生成更个性化的饮食和训练建议。'
        : '可选配置。未连接前仍可先记录训练和使用本地计划。',
      ready: state.aiReady,
      icon: 'hardware-chip-outline' as const,
      actionLabel: state.aiReady ? '查看 AI 设置' : '连接 AI',
      route: '/settings/ai',
    },
    {
      key: 'plan',
      title: '准备训练计划',
      description: state.todayPlan
        ? '今天已经有训练安排，进入计划页可继续查看。'
        : '设好目标后即可生成首个计划，没有 AI 时也能先用入门方案。',
      ready: Boolean(state.todayPlan),
      icon: 'calendar-outline' as const,
      actionLabel: state.todayPlan ? '查看计划' : '生成计划',
      route: '/(tabs)/plan',
    },
  ];

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text style={styles.loadingText}>正在同步今日数据...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.header}>
        <Text style={styles.greeting}>
          {greeting}，{state.profile?.nickname || '开始今天的训练'}
        </Text>
        <Text style={styles.subGreeting}>先打开主页，资料和 AI 设置都放在这里按需完成。</Text>
        <Text style={styles.date}>
          {new Date().toLocaleDateString('zh-CN', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>今日概览</Text>
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroEyebrow}>Today</Text>
              <Text style={styles.heroTitle}>
                {state.todayPlan
                  ? formatFocusType(state.todayPlan.focus_type)
                  : '今天还没有安排训练'}
              </Text>
              <Text style={styles.heroSubtitle}>
                {state.todayPlan
                  ? state.todayPlan.target_duration_min
                    ? `建议完成 ${state.todayPlan.target_duration_min} 分钟`
                    : '计划已建立，可进入详情补充时长和动作'
                  : '先设置目标，再生成 AI 计划或入门计划。'}
              </Text>
            </View>
            <TouchableOpacity style={styles.heroAction} onPress={() => router.push('/(tabs)/plan')}>
              <Text style={styles.heroActionText}>{state.todayPlan ? '查看' : '去设置'}</Text>
            </TouchableOpacity>
          </View>
          {state.todayPlan?.coach_note ? (
            <Text style={styles.heroNote}>{state.todayPlan.coach_note}</Text>
          ) : null}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>开始设置</Text>
        {setupItems.map(item => (
          <TouchableOpacity
            key={item.key}
            style={styles.setupCard}
            onPress={() => router.push(item.route as any)}
          >
            <View style={styles.setupIconWrap}>
              <Ionicons
                name={item.ready ? 'checkmark-circle' : item.icon}
                size={22}
                color={item.ready ? '#10B981' : '#3B82F6'}
              />
            </View>
            <View style={styles.setupInfo}>
              <Text style={styles.setupTitle}>{item.title}</Text>
              <Text style={styles.setupDescription}>{item.description}</Text>
            </View>
            <Text style={styles.setupAction}>{item.actionLabel}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>快速操作</Text>
        <View style={styles.actionsGrid}>
          <QuickAction
            icon="restaurant-outline"
            label="记录饮食"
            onPress={() => router.push('/logs/meals')}
          />
          <QuickAction
            icon="water-outline"
            label="补水记录"
            onPress={() => router.push('/logs/water')}
          />
          <QuickAction
            icon="scale-outline"
            label="记录体重"
            onPress={() => {
              setWeightValue(state.weight ?? 0);
              setShowWeightModal(true);
            }}
          />
          <QuickAction
            icon="walk-outline"
            label="开始跑步"
            onPress={() => router.push('/(tabs)/run')}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>今日进度</Text>
        <View style={styles.progressGrid}>
          <ProgressCard
            value={`${state.workoutCount}/${state.todayPlan ? 1 : 0}`}
            label="训练完成"
            accent="#3B82F6"
          />
          <ProgressCard
            value={`${Math.round(state.calories)}/${calorieGoal}`}
            label="热量摄入"
            accent="#F97316"
          />
          <ProgressCard
            value={`${Math.round(state.water)}/${waterGoal}`}
            label="饮水毫升"
            accent="#0EA5E9"
          />
          <ProgressCard
            value={state.weight ? state.weight.toFixed(1) : '--'}
            label="最近体重 kg"
            accent="#10B981"
          />
        </View>
        {state.streak > 0 ? (
          <View style={styles.streakBanner}>
            <Ionicons name="flame" size={18} color="#F59E0B" />
            <Text style={styles.streakText}>已连续坚持 {state.streak} 天训练，继续保持！</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.section}>
        <View
          style={[styles.coachCard, state.aiReady ? styles.coachCardReady : styles.coachCardLocal]}
        >
          <Ionicons
            name={state.aiReady ? 'sparkles' : 'construct-outline'}
            size={22}
            color={state.aiReady ? '#7C3AED' : '#1D4ED8'}
          />
          <View style={styles.coachInfo}>
            <Text style={styles.coachTitle}>
              {state.aiReady ? 'AI 教练已就绪' : '当前为本地模式'}
            </Text>
            <Text style={styles.coachDescription}>
              {state.aiReady
                ? '完成目标设置后可以生成更个性化的计划，后续还能根据记录动态调整。'
                : '你现在就能开始记录训练和生成基础计划，等需要更个性化建议时再连接 AI。'}
            </Text>
          </View>
        </View>
      </View>

      <Modal visible={showWeightModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>快速记录体重</Text>
            <Text style={styles.modalLabel}>
              滚动选择当前体重，稍后可以在资料页补充更完整的身体数据。
            </Text>
            <NumericWheel
              value={weightValue}
              onChange={setWeightValue}
              min={20}
              max={300}
              step={0.5}
              decimals={1}
              suffix="kg"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalSecondary}
                onPress={() => {
                  setShowWeightModal(false);
                  setWeightValue(0);
                }}
              >
                <Text style={styles.modalSecondaryText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalPrimary} onPress={handleLogWeight}>
                <Text style={styles.modalPrimaryText}>保存</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.actionButton} onPress={onPress}>
      <Ionicons name={icon} size={24} color="#2563EB" />
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function ProgressCard({ value, label, accent }: { value: string; label: string; accent: string }) {
  return (
    <View style={styles.progressCard}>
      <Text style={[styles.progressValue, { color: accent }]}>{value}</Text>
      <Text style={styles.progressLabel}>{label}</Text>
    </View>
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了';
  if (hour < 12) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function formatFocusType(type: string) {
  const map: Record<string, string> = {
    upper_body: '上肢训练',
    lower_body: '下肢训练',
    full_body: '全身训练',
    run: '跑步训练',
    recovery: '恢复训练',
    rest: '休息恢复',
  };
  return map[type] || type;
}

function describeGoal(goalType: string) {
  const labels: Record<string, string> = {
    fat_loss: '当前目标：减脂',
    muscle_gain: '当前目标：增肌',
    endurance: '当前目标：耐力提升',
    maintenance: '当前目标：维持状态',
    recomposition: '当前目标：体态重组',
  };
  return labels[goalType] || '目标已设置';
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7FB' },
  contentContainer: { paddingBottom: 32 },
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F4F7FB',
  },
  loadingText: { marginTop: 12, fontSize: 15, color: '#64748B' },
  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 28,
    backgroundColor: '#0F172A',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  greeting: { fontSize: 28, fontWeight: '700', color: '#F8FAFC', lineHeight: 36 },
  subGreeting: { marginTop: 10, fontSize: 14, color: '#CBD5E1', lineHeight: 20 },
  date: { marginTop: 12, fontSize: 14, color: '#93C5FD' },
  section: { paddingHorizontal: 20, marginTop: 22 },
  sectionTitle: { marginBottom: 12, fontSize: 18, fontWeight: '600', color: '#0F172A' },
  heroCard: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 3,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroTitle: { marginTop: 6, fontSize: 22, fontWeight: '700', color: '#0F172A' },
  heroSubtitle: { marginTop: 8, fontSize: 14, lineHeight: 20, color: '#475569', maxWidth: 220 },
  heroAction: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  heroActionText: { color: '#1D4ED8', fontSize: 14, fontWeight: '600' },
  heroNote: { marginTop: 12, fontSize: 13, lineHeight: 18, color: '#1D4ED8' },
  setupCard: {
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
  setupIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  setupInfo: { flex: 1 },
  setupTitle: { fontSize: 16, fontWeight: '600', color: '#0F172A' },
  setupDescription: { marginTop: 4, fontSize: 13, lineHeight: 18, color: '#64748B' },
  setupAction: { marginLeft: 12, color: '#2563EB', fontSize: 13, fontWeight: '600' },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  actionButton: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 14,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  actionLabel: { marginTop: 10, fontSize: 14, color: '#334155', fontWeight: '500' },
  progressGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  streakBanner: {
    marginTop: 4,
    backgroundColor: '#FFFBEB',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  streakText: { marginLeft: 8, fontSize: 13, color: '#92400E', fontWeight: '600' },
  progressCard: {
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
  progressValue: { fontSize: 24, fontWeight: '700' },
  progressLabel: { marginTop: 6, fontSize: 13, color: '#64748B' },
  coachCard: {
    borderRadius: 18,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  coachCardReady: { backgroundColor: '#F3E8FF' },
  coachCardLocal: { backgroundColor: '#DBEAFE' },
  coachInfo: { flex: 1, marginLeft: 12 },
  coachTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  coachDescription: { marginTop: 6, fontSize: 14, lineHeight: 20, color: '#475569' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#0F172A' },
  modalLabel: { marginTop: 8, fontSize: 14, lineHeight: 20, color: '#64748B', marginBottom: 12 },
  modalButtons: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 },
  modalSecondary: {
    width: '48%',
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  modalSecondaryText: { color: '#475569', fontSize: 15, fontWeight: '600' },
  modalPrimary: {
    width: '48%',
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    alignItems: 'center',
  },
  modalPrimaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
});
