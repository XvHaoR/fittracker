import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../src/database/services';
import { DEFAULT_PROTEIN_GOAL_G, DEFAULT_WATER_GOAL_ML } from '../../src/shared/constants';
import { getToday, shiftDateStr } from '../../src/shared/utils';
import { ExercisePerformed, GoalProfile, WorkoutDayPlan } from '../../src/shared/types/database';
import { detectNewPRs } from '../../src/shared/stats/pr';
import { PerformanceRow, PRMetric } from '../../src/shared/stats/types';
import { buildLastSessionMap, formatPrefillLabel, toPrefill } from '../../src/shared/stats/prefill';
import { parseReps } from '../../src/shared/stats/reps';
import { computeCompletionRatio, estimateDurationFromItems } from '../../src/shared/stats/progress';
import { NumericWheel, ValueField } from '../../src/shared/components/InputControls';

type FocusType = WorkoutDayPlan['focus_type'];

interface PlannedWorkoutItem {
  name: string;
  category: string | null;
  sets: number | null;
  reps_text: string | null;
  weight_hint?: string | null;
  rest_sec?: number | null;
  note?: string | null;
}

interface WorkoutDraftItem {
  name: string;
  category: string | null;
  plannedSets: number | null;
  plannedReps: string | null;
  // 0 = 未填写（步进器友好哨兵）
  completedSets: number;
  completedReps: number;
  weightValue: number;
  restSec: number | null;
  note: string;
}

interface GeneratedPlanBundle {
  plan: {
    title: string;
    start_date: string;
    end_date: string;
    duration_days: number;
    goal_focus: string;
    coach_note: string | null;
    previous_plan_id: string | null;
  };
  dayPlans: {
    plan_date: string;
    focus_type: FocusType;
    target_duration_min: number | null;
    calorie_target_kcal: number | null;
    protein_target_g: number | null;
    water_target_ml: number | null;
    coach_note: string | null;
    run_target_json: string | null;
    workout_items_json: string | null;
  }[];
  source: 'ai' | 'local';
}

const VALID_FOCUS_TYPES = new Set<FocusType>([
  'upper_body',
  'lower_body',
  'full_body',
  'run',
  'recovery',
  'rest',
]);
const PLAN_DURATION_OPTIONS = [7, 14, 28] as const;

const TEXT = {
  title: '计划',
  subtitle: '把训练拆成每天都能直接打卡的详细动作。',
  noPlan: '还没有训练计划',
  noPlanDesc: '选择 7 天、14 天或 28 天，生成一份可以直接执行的详细训练安排。',
  next7Days: '接下来 7 天',
  noDays: '当前没有可显示的日计划',
  noDaysDesc: '生成计划后，这里会展示本周的训练安排。',
  chooseDuration: '选择计划周期',
  chooseDurationDesc: '周期越短，AI 通常返回越快；周期越长，计划会更完整。',
  cancel: '取消',
  saved: '已保存',
  savedDesc: '今天的完成情况已经记录。',
  saveFailed: '保存失败',
  actionFailed: '操作失败',
  planFailed: '生成失败',
  goalRequired: '还不能生成计划',
  goalRequiredDesc: '请先在目标页选择你的训练目标。',
  aiReady: 'AI 详细计划已生成',
  starterReady: '已生成详细入门计划',
  aiReadyDesc: '每天都包含动作、组数和建议次数，可以逐项打卡。',
  localFallback: '当前未接入 AI，已先创建一份可以直接执行的详细计划。',
  localFallbackWithReason: '暂时无法使用 AI，已回退到本地详细计划。\n\n原因：',
  currentPlan: '当前训练计划',
  localMode: '本地计划',
  aiMode: 'AI 计划',
  generate: '选择周期并生成计划',
  regenerate: '选择周期后重新生成',
  generating: '正在生成详细计划...',
  close: '关闭',
  skip: '跳过',
  detail: '训练详情',
  runTarget: '跑步目标',
  noStrength: '今天没有力量动作',
  noStrengthDesc: '如果今天是跑步、恢复或休息日，可以直接保存备注。',
  note: '整体备注',
  saveLog: '保存今天的完成记录',
  saving: '保存中...',
  targetDuration: '预计时长',
  estimatedItems: '详细动作',
  itemSets: '计划组数',
  itemReps: '建议次数',
  completedSets: '完成组数',
  completedReps: '完成次数',
  weight: '重量',
  itemNote: '动作备注',
  placeholderSets: '例如 4',
  placeholderReps: '例如 10',
  placeholderWeight: '例如 20',
  placeholderNote: '感受、疼痛或重量调整都可以写在这里',
  placeholderSummary: '今天的状态、体感、完成情况',
};

export default function PlanScreen() {
  const [plan, setPlan] = useState<any>(null);
  const [weekDays, setWeekDays] = useState<WorkoutDayPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [savingCompletion, setSavingCompletion] = useState(false);
  const [aiReady, setAiReady] = useState(false);
  const [selectedDay, setSelectedDay] = useState<WorkoutDayPlan | null>(null);
  const [draftItems, setDraftItems] = useState<WorkoutDraftItem[]>([]);
  const [lastSessions, setLastSessions] = useState<Map<string, PerformanceRow>>(new Map());
  const [completionNote, setCompletionNote] = useState('');
  const [completionId, setCompletionId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [])
  );

  async function loadData() {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.ensurePrimaryProfile();
      const [activePlan, settings, apiKey] = await Promise.all([
        services.workoutPlan.getActive(profile.id),
        services.ai.getSettings(),
        services.ai.getApiKey(),
      ]);
      setPlan(activePlan);
      setAiReady(Boolean(settings && apiKey));
      if (!activePlan) {
        setWeekDays([]);
        return;
      }
      const days = await services.workoutPlan.getWeekDayPlans(activePlan.id, getToday());
      setWeekDays(days);
    } catch {
      setPlan(null);
      setWeekDays([]);
      setAiReady(false);
    } finally {
      setLoading(false);
    }
  }

  async function openDayDetail(day: WorkoutDayPlan) {
    const services = getServices();
    const completion = await services.workoutPlan.getCompletionByPlanDayId(day.id);
    const performed = completion
      ? await services.exercisePerformed.getByCompletionId(completion.id)
      : [];
    setSelectedDay(day);
    setCompletionId(completion?.id ?? null);
    setCompletionNote(completion?.note ?? '');
    setDraftItems(buildDraftItems(parseWorkoutItems(day.workout_items_json), performed));

    // 上次记录预填：排除本次 completion，避免"上次"指向正在编辑的记录。
    try {
      const profile = await services.userProfile.ensurePrimaryProfile();
      const allPerformances = await services.exerciseStats.getAllPerformances(profile.id);
      setLastSessions(
        buildLastSessionMap(allPerformances.filter(r => r.workoutCompletionId !== completion?.id))
      );
    } catch {
      setLastSessions(new Map());
    }
  }

  function closeDayDetail() {
    setSelectedDay(null);
    setCompletionId(null);
    setCompletionNote('');
    setDraftItems([]);
    setLastSessions(new Map());
  }

  function updateDraftItem(index: number, patch: Partial<WorkoutDraftItem>) {
    setDraftItems(current =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item))
    );
  }

  function promptGeneratePlan() {
    if (generating) {
      return;
    }
    Alert.alert(TEXT.chooseDuration, TEXT.chooseDurationDesc, [
      ...PLAN_DURATION_OPTIONS.map(days => ({
        text: `${days} 天`,
        onPress: () => {
          void handleGeneratePlan(days);
        },
      })),
      { text: TEXT.cancel, style: 'cancel' },
    ]);
  }

  async function handleSaveCompletion() {
    if (!selectedDay) {
      return;
    }
    setSavingCompletion(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.ensurePrimaryProfile();
      const ratio = computeCompletionRatio(draftItems, selectedDay.focus_type);
      const duration =
        selectedDay.target_duration_min ??
        estimateDurationFromItems(draftItems, selectedDay.focus_type);
      const completionType =
        selectedDay.focus_type === 'rest'
          ? 'skipped'
          : ratio >= 1
            ? 'as_planned'
            : ratio > 0
              ? 'partial'
              : 'skipped';

      let nextCompletionId = completionId;
      if (nextCompletionId) {
        await services.workoutPlan.updateCompletion(nextCompletionId, {
          completed_date: new Date().toISOString(),
          completion_type: completionType,
          duration_min: duration,
          completion_ratio: ratio,
          note: completionNote.trim() || null,
        });
      } else {
        const created = await services.workoutPlan.logCompletion({
          user_id: profile.id,
          plan_day_id: selectedDay.id,
          completed_date: new Date().toISOString(),
          completion_type: completionType,
          perceived_effort: null,
          duration_min: duration,
          completion_ratio: ratio,
          deviation_reason: null,
          note: completionNote.trim() || null,
        });
        nextCompletionId = created.id;
      }

      if (!nextCompletionId) {
        throw new Error('Workout log save failed.');
      }

      await services.exercisePerformed.deleteByCompletionId(nextCompletionId);
      for (const item of draftItems) {
        const completedSets = item.completedSets > 0 ? item.completedSets : null;
        const completedReps = item.completedReps > 0 ? String(item.completedReps) : '';
        const weightValue = item.weightValue > 0 ? item.weightValue : null;
        const note = item.note.trim();
        if (!completedSets && !completedReps && !weightValue && !note) {
          continue;
        }
        await services.exercisePerformed.create({
          workout_completion_id: nextCompletionId,
          name: item.name,
          category: item.category,
          sets: completedSets ?? item.plannedSets,
          reps_text: completedReps || item.plannedReps,
          weight_value: weightValue,
          distance_km: null,
          duration_min: null,
          rest_sec: item.restSec,
          rpe: null,
          note: note || null,
        });
      }

      await services.workoutPlan.markDayComplete(
        selectedDay.id,
        completionType === 'skipped' ? 'skipped' : 'completed'
      );

      let prMessage = '';
      try {
        const performed = await services.exercisePerformed.getByCompletionId(nextCompletionId);
        const allPerformances = await services.exerciseStats.getAllPerformances(profile.id);
        const newlyAdded = performed.map(item =>
          toPerformanceRow(item, nextCompletionId, getToday())
        );
        const hits = detectNewPRs(allPerformances, newlyAdded);
        if (hits.length > 0) {
          prMessage = hits
            .slice(0, 5)
            .map(
              hit =>
                `${hit.name} ${prMetricLabel(hit.metric)} ${formatPRValue(hit.metric, hit.value)}`
            )
            .join('\n');
        }
      } catch {
        // PR detection must never block the save flow.
      }

      closeDayDetail();
      await loadData();
      if (prMessage) {
        Alert.alert('🎉 新纪录', prMessage);
      } else {
        Alert.alert(TEXT.saved, TEXT.savedDesc);
      }
    } catch (error: any) {
      Alert.alert(TEXT.saveFailed, error?.message || '请稍后重试。');
    } finally {
      setSavingCompletion(false);
    }
  }

  async function handleGeneratePlan(durationDays: number) {
    setGenerating(true);
    let fallbackReason = '';
    try {
      const services = getServices();
      const profile = await services.userProfile.ensurePrimaryProfile();
      const [goal, baseline, settings, apiKey, activePlan] = await Promise.all([
        services.goalProfile.getActive(profile.id),
        services.bodyBaseline.getLatest(profile.id),
        services.ai.getSettings(),
        services.ai.getApiKey(),
        services.workoutPlan.getActive(profile.id),
      ]);

      if (!goal) {
        Alert.alert(TEXT.goalRequired, TEXT.goalRequiredDesc);
        return;
      }

      const aiConfigured = Boolean(settings && apiKey);
      let generated: GeneratedPlanBundle;

      if (aiConfigured) {
        try {
          const aiResponse = await services.ai.generatePlan({
            userProfile: { ...profile, body_baseline: baseline },
            goalProfile: goal,
            recentEvents: [],
            weeklySummaries: [],
            currentPlan: activePlan,
            durationDays,
          });
          generated = normalizeAIPlan(aiResponse, goal, activePlan?.id ?? null, durationDays);
        } catch (error: any) {
          fallbackReason = error?.message || 'AI generation failed';
          generated = createStarterPlan(goal, activePlan?.id ?? null, durationDays);
        }
      } else {
        generated = createStarterPlan(goal, activePlan?.id ?? null, durationDays);
      }

      await services.workoutPlan.archiveActivePlans(profile.id, 'replaced');
      const nextPlan = await services.workoutPlan.create({
        user_id: profile.id,
        title: generated.plan.title,
        start_date: generated.plan.start_date,
        end_date: generated.plan.end_date,
        duration_days: generated.plan.duration_days,
        goal_focus: generated.plan.goal_focus,
        status: 'active',
        source_type: generated.source === 'ai' ? 'ai' : 'manual',
        based_on_goal_id: goal.id,
        coach_note: generated.plan.coach_note,
        adjustment_policy_json: null,
        version_no: (activePlan?.version_no || 0) + 1,
        previous_plan_id: generated.plan.previous_plan_id,
      });

      for (const dayPlan of generated.dayPlans) {
        await services.workoutPlan.createDayPlan({
          plan_id: nextPlan.id,
          user_id: profile.id,
          plan_date: dayPlan.plan_date,
          focus_type: dayPlan.focus_type,
          target_duration_min: dayPlan.target_duration_min,
          calorie_target_kcal: dayPlan.calorie_target_kcal,
          protein_target_g: dayPlan.protein_target_g,
          water_target_ml: dayPlan.water_target_ml,
          coach_note: dayPlan.coach_note,
          run_target_json: dayPlan.run_target_json,
          workout_items_json: dayPlan.workout_items_json,
          status: 'planned',
        });
      }

      if (generated.source === 'ai') {
        await services.ai.savePlanVersion(
          profile.id,
          'initial_plan',
          { goal, activePlan, durationDays },
          { plan: generated.plan, day_plans: generated.dayPlans } as any,
          nextPlan.id
        );
      }

      await loadData();
      Alert.alert(
        generated.source === 'ai' ? TEXT.aiReady : TEXT.starterReady,
        generated.source === 'ai'
          ? TEXT.aiReadyDesc
          : fallbackReason
            ? `${TEXT.localFallbackWithReason}${fallbackReason}`
            : TEXT.localFallback
      );
    } catch (error: any) {
      Alert.alert(TEXT.planFailed, error?.message || '请稍后重试。');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSkipDay(day: WorkoutDayPlan) {
    try {
      const services = getServices();
      await services.workoutPlan.markDayComplete(day.id, 'skipped');
      closeDayDetail();
      await loadData();
    } catch (error: any) {
      Alert.alert(TEXT.actionFailed, error?.message || '请稍后重试。');
    }
  }

  const today = getToday();
  const selectedRunTarget = useMemo(() => {
    if (!selectedDay?.run_target_json) {
      return null;
    }
    try {
      return JSON.parse(selectedDay.run_target_json);
    } catch {
      return null;
    }
  }, [selectedDay]);

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView>
        <View style={styles.header}>
          <Text style={styles.title}>{TEXT.title}</Text>
          <Text style={styles.headerSubtitle}>{TEXT.subtitle}</Text>
        </View>

        <View style={styles.section}>
          {plan ? (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleWrap}>
                  <Text style={styles.cardTitle}>{safeText(plan.title, TEXT.currentPlan)}</Text>
                  <Text style={styles.cardDate}>
                    {formatDateRange(plan.start_date, plan.end_date)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.badge,
                    plan.source_type === 'ai' ? styles.badgeAi : styles.badgeLocal,
                  ]}
                >
                  <Text style={styles.badgeText}>
                    {plan.source_type === 'ai' ? TEXT.aiMode : TEXT.localMode}
                  </Text>
                </View>
              </View>
              {!!plan.coach_note && (
                <Text style={styles.cardNote}>{safeText(plan.coach_note, '')}</Text>
              )}
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{TEXT.noPlan}</Text>
              <Text style={styles.cardSubtitle}>{TEXT.noPlanDesc}</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.generateButton, generating && styles.generateButtonDisabled]}
            onPress={promptGeneratePlan}
            disabled={generating}
          >
            {generating ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="sparkles" size={18} color="#FFFFFF" />
            )}
            <Text style={styles.generateButtonText}>
              {generating ? TEXT.generating : plan ? TEXT.regenerate : TEXT.generate}
            </Text>
          </TouchableOpacity>
          <Text style={styles.generateHint}>
            {aiReady
              ? '已启用 AI，可选 7 / 14 / 28 天周期生成详细计划。'
              : '未配置 AI 时会自动回退到本地详细计划。'}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{TEXT.next7Days}</Text>
          {weekDays.length > 0 ? (
            weekDays.map(day => {
              const items = parseWorkoutItems(day.workout_items_json);
              const isToday = day.plan_date === today;
              return (
                <TouchableOpacity
                  key={day.id}
                  style={[styles.dayCard, isToday && styles.dayCardToday]}
                  onPress={() => {
                    void openDayDetail(day);
                  }}
                >
                  <View style={styles.dayInfo}>
                    <Text style={[styles.dayName, isToday && styles.dayNameToday]}>
                      {formatChineseDate(day.plan_date)}
                    </Text>
                    <Text style={styles.dayFocus}>{formatFocusType(day.focus_type)}</Text>
                    <Text style={styles.dayMeta}>
                      {day.target_duration_min ? `${day.target_duration_min} 分钟` : '灵活安排'}
                      {items.length ? ` · ${items.length} 个动作` : ''}
                      {day.status === 'completed' ? ' · 已完成' : ''}
                      {day.status === 'skipped' ? ' · 已跳过' : ''}
                    </Text>
                    {!!day.coach_note && (
                      <Text style={styles.dayHint}>{safeText(day.coach_note, '')}</Text>
                    )}
                  </View>
                  <Ionicons
                    name={day.status === 'completed' ? 'checkmark-circle' : 'chevron-forward'}
                    size={24}
                    color={day.status === 'completed' ? '#16A34A' : '#94A3B8'}
                  />
                </TouchableOpacity>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>{TEXT.noDays}</Text>
              <Text style={styles.emptyText}>{TEXT.noDaysDesc}</Text>
            </View>
          )}
        </View>
      </ScrollView>

      <Modal visible={Boolean(selectedDay)} animationType="slide" onRequestClose={closeDayDetail}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeDayDetail}>
              <Text style={styles.modalAction}>{TEXT.close}</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {selectedDay ? formatChineseDate(selectedDay.plan_date) : TEXT.detail}
            </Text>
            <TouchableOpacity
              onPress={() => {
                if (selectedDay) {
                  void handleSkipDay(selectedDay);
                }
              }}
              disabled={!selectedDay || savingCompletion}
            >
              <Text style={[styles.modalAction, styles.skipAction]}>{TEXT.skip}</Text>
            </TouchableOpacity>
          </View>

          {selectedDay && (
            <ScrollView
              style={styles.modalContent}
              contentContainerStyle={styles.modalContentInner}
            >
              <Text style={styles.detailTitle}>{formatFocusType(selectedDay.focus_type)}</Text>
              <Text style={styles.dayCoachNote}>
                {safeText(selectedDay.coach_note, defaultNoteForFocus(selectedDay.focus_type))}
              </Text>

              <View style={styles.detailMetaWrap}>
                <View style={styles.detailMetaCard}>
                  <Text style={styles.detailMetaLabel}>{TEXT.targetDuration}</Text>
                  <Text style={styles.detailMetaValue}>
                    {selectedDay.target_duration_min
                      ? `${selectedDay.target_duration_min} 分钟`
                      : '--'}
                  </Text>
                </View>
                <View style={styles.detailMetaCard}>
                  <Text style={styles.detailMetaLabel}>{TEXT.estimatedItems}</Text>
                  <Text style={styles.detailMetaValue}>{draftItems.length}</Text>
                </View>
              </View>

              {selectedRunTarget && (
                <View style={styles.runTargetCard}>
                  <Text style={styles.runTargetTitle}>{TEXT.runTarget}</Text>
                  <Text style={styles.runTargetText}>
                    {`距离 ${selectedRunTarget.distance_km || '--'} km`}
                    {selectedRunTarget.pace_target
                      ? ` · 配速 ${selectedRunTarget.pace_target}`
                      : ''}
                  </Text>
                </View>
              )}
              {draftItems.length > 0 ? (
                draftItems.map((item, index) => (
                  <View key={`${item.name}-${index}`} style={styles.itemCard}>
                    <Text style={styles.itemTitle}>{item.name}</Text>
                    <Text style={styles.itemPlanMeta}>
                      {TEXT.itemSets}：{item.plannedSets ?? '--'} 组 {TEXT.itemReps}：
                      {item.plannedReps || '--'}
                    </Text>
                    {!!item.note && <Text style={styles.itemHint}>{item.note}</Text>}

                    {(() => {
                      const last = lastSessions.get(item.name);
                      const label = last ? formatPrefillLabel(toPrefill(last)) : null;
                      const isEmpty =
                        item.completedSets <= 0 && item.completedReps <= 0 && item.weightValue <= 0;
                      if (!last || !label || !isEmpty) {
                        return null;
                      }
                      return (
                        <TouchableOpacity
                          style={styles.fillChip}
                          onPress={() =>
                            updateDraftItem(index, {
                              completedSets: last.sets ?? 0,
                              completedReps: parseReps(last.repsText) ?? 0,
                              weightValue: last.weightKg ?? 0,
                            })
                          }
                        >
                          <Ionicons name="time-outline" size={14} color="#2563EB" />
                          <Text style={styles.fillChipText}>{label}</Text>
                        </TouchableOpacity>
                      );
                    })()}

                    <View style={styles.inlineInputs}>
                      <View style={styles.inlineField}>
                        <Text style={styles.inputLabel}>{TEXT.completedSets}</Text>
                        <NumericWheel
                          value={item.completedSets}
                          onChange={value => updateDraftItem(index, { completedSets: value })}
                          min={1}
                          max={10}
                          step={1}
                          suffix="组"
                          visibleCount={3}
                        />
                      </View>
                      <View style={styles.inlineField}>
                        <ValueField
                          label={TEXT.completedReps}
                          value={item.completedReps}
                          onChange={value => updateDraftItem(index, { completedReps: value })}
                          min={0}
                          max={100}
                          step={1}
                          suffix="次"
                        />
                      </View>
                    </View>

                    <View style={styles.inlineField}>
                      <Text style={styles.inputLabel}>{TEXT.weight}</Text>
                      <NumericWheel
                        value={item.weightValue}
                        onChange={value => updateDraftItem(index, { weightValue: value })}
                        min={0}
                        max={200}
                        step={2.5}
                        decimals={1}
                        suffix="kg"
                      />
                    </View>

                    <View style={styles.inlineField}>
                      <Text style={styles.inputLabel}>{TEXT.itemNote}</Text>
                      <TextInput
                        style={[styles.input, styles.inputArea]}
                        value={item.note}
                        onChangeText={text => updateDraftItem(index, { note: text })}
                        placeholder={TEXT.placeholderNote}
                        placeholderTextColor="#94A3B8"
                        multiline
                        numberOfLines={3}
                      />
                    </View>
                  </View>
                ))
              ) : (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyTitle}>{TEXT.noStrength}</Text>
                  <Text style={styles.emptyText}>{TEXT.noStrengthDesc}</Text>
                </View>
              )}

              <View style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>{TEXT.note}</Text>
                <TextInput
                  style={[styles.input, styles.summaryInput]}
                  value={completionNote}
                  onChangeText={setCompletionNote}
                  placeholder={TEXT.placeholderSummary}
                  placeholderTextColor="#94A3B8"
                  multiline
                  numberOfLines={4}
                />
              </View>

              <TouchableOpacity
                style={[styles.saveButton, savingCompletion && styles.generateButtonDisabled]}
                onPress={() => {
                  void handleSaveCompletion();
                }}
                disabled={savingCompletion}
              >
                {savingCompletion ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                )}
                <Text style={styles.saveButtonText}>
                  {savingCompletion ? TEXT.saving : TEXT.saveLog}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  );
}

function parseWorkoutItems(rawJson: string | null): PlannedWorkoutItem[] {
  const parsed = tryParseJsonArray(rawJson);
  if (!parsed.length) {
    return [];
  }
  return parsed
    .map(item => ({
      name: safeExerciseName(item?.name),
      category: safeOptionalText(item?.category),
      sets: parsePositiveInt(item?.sets),
      reps_text: safeOptionalText(item?.reps_text),
      weight_hint: safeOptionalText(item?.weight_hint),
      rest_sec: parsePositiveInt(item?.rest_sec),
      note: safeOptionalText(item?.note),
    }))
    .filter(item => Boolean(item.name));
}

function buildDraftItems(
  plannedItems: PlannedWorkoutItem[],
  performedItems: ExercisePerformed[]
): WorkoutDraftItem[] {
  const performedMap = new Map(performedItems.map(item => [item.name, item]));
  return plannedItems.map(item => {
    const performed = performedMap.get(item.name);
    return {
      name: item.name,
      category: item.category,
      plannedSets: item.sets,
      plannedReps: item.reps_text,
      completedSets: performed?.sets ?? 0,
      completedReps: performed?.reps_text ? (parseReps(performed.reps_text) ?? 0) : 0,
      weightValue: performed?.weight_value ?? 0,
      restSec: item.rest_sec ?? null,
      note: performed?.note || item.note || '',
    };
  });
}

function createStarterPlan(
  goal: GoalProfile,
  previousPlanId: string | null,
  durationDays: number
): GeneratedPlanBundle {
  const startDate = getToday();
  const goalFocus = goalLabel(goal.goal_type);
  const weeklyPattern = getStarterPattern(goal.goal_type);
  const dayPlans = Array.from({ length: durationDays }, (_, index) => {
    const focusType = weeklyPattern[index % weeklyPattern.length];
    const date = shiftDateStr(startDate, index);
    const items = buildStarterWorkoutItems(focusType, goal.goal_type);
    const targetDuration =
      focusType === 'run' ? 35 : focusType === 'recovery' ? 25 : focusType === 'rest' ? 20 : 45;
    return {
      plan_date: date,
      focus_type: focusType,
      target_duration_min: targetDuration,
      calorie_target_kcal: suggestCalories(goal.goal_type, focusType),
      protein_target_g: goal.target_protein_g || DEFAULT_PROTEIN_GOAL_G,
      water_target_ml: goal.target_water_ml || DEFAULT_WATER_GOAL_ML,
      coach_note: getStarterNote(goal.goal_type, focusType),
      run_target_json:
        focusType === 'run'
          ? JSON.stringify({
              distance_km: goal.goal_type === 'endurance' ? 5 : 3,
              pace_target: goal.goal_type === 'endurance' ? '6:30-7:00' : '7:00-7:30',
            })
          : null,
      workout_items_json: items.length ? JSON.stringify(items) : null,
    };
  });

  return {
    plan: {
      title: `${durationDays}天${goalFocus}计划`,
      start_date: startDate,
      end_date: shiftDateStr(startDate, durationDays - 1),
      duration_days: durationDays,
      goal_focus: goalFocus,
      coach_note: '先按照当前计划连续打卡，AI 会结合你的完成情况再进一步调整。',
      previous_plan_id: previousPlanId,
    },
    dayPlans,
    source: 'local',
  };
}

function normalizeAIPlan(
  aiResponse: { plan: any; dayPlans: any[] },
  goal: GoalProfile,
  previousPlanId: string | null,
  durationDays: number
): GeneratedPlanBundle {
  const starter = createStarterPlan(goal, previousPlanId, durationDays);
  const aiDayPlans = Array.isArray(aiResponse.dayPlans) ? aiResponse.dayPlans : [];
  const dayPlans = starter.dayPlans.map((fallbackDay, index) => {
    const aiDay = aiDayPlans[index] || {};
    const focusType = VALID_FOCUS_TYPES.has(aiDay.focus_type)
      ? aiDay.focus_type
      : fallbackDay.focus_type;
    return {
      plan_date: fallbackDay.plan_date,
      focus_type: focusType,
      target_duration_min:
        parsePositiveInt(aiDay.target_duration_min) ?? fallbackDay.target_duration_min,
      calorie_target_kcal:
        parsePositiveInt(aiDay.calorie_target_kcal) ?? fallbackDay.calorie_target_kcal,
      protein_target_g: parsePositiveInt(aiDay.protein_target_g) ?? fallbackDay.protein_target_g,
      water_target_ml: parsePositiveInt(aiDay.water_target_ml) ?? fallbackDay.water_target_ml,
      coach_note: safeText(aiDay.coach_note, fallbackDay.coach_note || ''),
      run_target_json: normalizeRunTarget(
        aiDay.run_target_json,
        focusType,
        fallbackDay.run_target_json
      ),
      workout_items_json: normalizeWorkoutItems(
        aiDay.workout_items_json,
        focusType,
        goal.goal_type
      ),
    };
  });

  return {
    plan: {
      title: safeText(aiResponse.plan?.title, starter.plan.title),
      start_date: starter.plan.start_date,
      end_date: starter.plan.end_date,
      duration_days: durationDays,
      goal_focus: safeText(aiResponse.plan?.goal_focus, starter.plan.goal_focus),
      coach_note: safeText(aiResponse.plan?.coach_note, starter.plan.coach_note || ''),
      previous_plan_id: previousPlanId,
    },
    dayPlans,
    source: 'ai',
  };
}

function normalizeWorkoutItems(
  rawValue: unknown,
  focusType: FocusType,
  goalType: GoalProfile['goal_type']
): string | null {
  const parsed = Array.isArray(rawValue)
    ? rawValue
    : tryParseJsonArray(typeof rawValue === 'string' ? rawValue : null);
  const normalized = parsed
    .map(item => ({
      name: safeExerciseName(item?.name),
      category: safeOptionalText(item?.category) || 'strength',
      sets: parsePositiveInt(item?.sets) ?? 3,
      reps_text: safeText(item?.reps_text, '10-12'),
      weight_hint: safeOptionalText(item?.weight_hint),
      rest_sec: parsePositiveInt(item?.rest_sec) ?? 60,
      note: safeOptionalText(item?.note),
    }))
    .filter(item => Boolean(item.name));

  if (normalized.length) {
    return JSON.stringify(normalized);
  }

  const fallback = buildStarterWorkoutItems(focusType, goalType);
  return fallback.length ? JSON.stringify(fallback) : null;
}

function normalizeRunTarget(
  rawValue: unknown,
  focusType: FocusType,
  fallbackJson: string | null
): string | null {
  if (focusType !== 'run') {
    return null;
  }
  if (rawValue && typeof rawValue === 'object') {
    return JSON.stringify(rawValue);
  }
  if (typeof rawValue === 'string') {
    try {
      return JSON.stringify(JSON.parse(rawValue));
    } catch {
      return fallbackJson;
    }
  }
  return fallbackJson;
}
function buildStarterWorkoutItems(
  focusType: FocusType,
  goalType: GoalProfile['goal_type']
): PlannedWorkoutItem[] {
  if (focusType === 'rest' || focusType === 'recovery' || focusType === 'run') {
    return [];
  }
  if (focusType === 'upper_body') {
    return [
      {
        name: '哑铃卧推',
        category: 'strength',
        sets: 4,
        reps_text: '8-10',
        rest_sec: 75,
        note: '肩胛后收，最后 2 组接近吃力。',
      },
      {
        name: '哑铃飞鸟',
        category: 'strength',
        sets: 3,
        reps_text: '12-15',
        rest_sec: 60,
        note: '进入顶点时收紧胸肌。',
      },
      {
        name: '坐姿划船',
        category: 'strength',
        sets: 4,
        reps_text: '10-12',
        rest_sec: 75,
        note: '先收肩胛再拉手肘。',
      },
      {
        name: '哑铃肩推',
        category: 'strength',
        sets: 3,
        reps_text: '10-12',
        rest_sec: 60,
        note: '保持核心收紧，避免腰部代偿。',
      },
    ];
  }
  if (focusType === 'lower_body') {
    return [
      {
        name: '杯式深蹲',
        category: 'strength',
        sets: 4,
        reps_text: '10-12',
        rest_sec: 75,
        note: '蹲至大腿接近平行，起身时脚掌发力。',
      },
      {
        name: '保加利亚分腿蹲',
        category: 'strength',
        sets: 3,
        reps_text: '10/10',
        rest_sec: 75,
        note: '两侧各完成后再休息。',
      },
      {
        name: '罗马尼亚硬拉',
        category: 'strength',
        sets: 4,
        reps_text: '8-10',
        rest_sec: 90,
        note: '重心后移，感受腿后侧拉伸。',
      },
      {
        name: '站姿提踵',
        category: 'strength',
        sets: 4,
        reps_text: '15-20',
        rest_sec: 45,
        note: '顶点停留 1 秒。',
      },
    ];
  }
  if (goalType === 'endurance') {
    return [
      {
        name: '台阶踏步',
        category: 'conditioning',
        sets: 4,
        reps_text: '60秒',
        rest_sec: 45,
        note: '以能对话但略喘的强度完成。',
      },
      {
        name: '哑铃深蹲',
        category: 'strength',
        sets: 3,
        reps_text: '12-15',
        rest_sec: 60,
        note: '以轻中重量提高心肺耐力。',
      },
      {
        name: '俯身划船',
        category: 'strength',
        sets: 3,
        reps_text: '12-15',
        rest_sec: 60,
        note: '拉起时吸气，还原时呼气。',
      },
      {
        name: '交替弓步',
        category: 'conditioning',
        sets: 3,
        reps_text: '12/12',
        rest_sec: 45,
        note: '节奏稳定，不要赶速度。',
      },
    ];
  }
  return [
    {
      name: '哑铃深蹲推举',
      category: 'strength',
      sets: 4,
      reps_text: '10-12',
      rest_sec: 75,
      note: '起身推举时保持节奏稳定。',
    },
    {
      name: '俯身哑铃划船',
      category: 'strength',
      sets: 4,
      reps_text: '10-12',
      rest_sec: 75,
      note: '小臂不要主导，背部发力。',
    },
    {
      name: '俯卧撑',
      category: 'strength',
      sets: 3,
      reps_text: '12-15',
      rest_sec: 60,
      note: '不够可以跪姿完成。',
    },
    {
      name: '平板支撑',
      category: 'core',
      sets: 3,
      reps_text: '40-60秒',
      rest_sec: 45,
      note: '保持身体成一条直线。',
    },
  ];
}

function getStarterPattern(goalType: GoalProfile['goal_type']): FocusType[] {
  switch (goalType) {
    case 'endurance':
      return ['run', 'upper_body', 'run', 'lower_body', 'recovery', 'full_body', 'rest'];
    case 'muscle_gain':
      return ['upper_body', 'lower_body', 'rest', 'full_body', 'upper_body', 'lower_body', 'rest'];
    case 'fat_loss':
      return ['full_body', 'run', 'upper_body', 'run', 'lower_body', 'recovery', 'rest'];
    case 'recomposition':
      return ['upper_body', 'lower_body', 'run', 'full_body', 'recovery', 'upper_body', 'rest'];
    case 'maintenance':
    default:
      return ['full_body', 'run', 'rest', 'upper_body', 'lower_body', 'recovery', 'rest'];
  }
}

function getStarterNote(goalType: GoalProfile['goal_type'], focusType: FocusType): string {
  if (focusType === 'run') return '今天优先完成距离和配速区间，不追求极限强度。';
  if (focusType === 'recovery') return '以拉伸、灵活性和低强度活动为主，保证身体恢复。';
  if (focusType === 'rest') return '今天休息，优先保证睡眠、补水和轻度活动。';
  if (goalType === 'muscle_gain') return '今天强调动作稳定和逐步增加负重。';
  if (goalType === 'fat_loss') return '今天优先保证训练密度和动作质量。';
  if (goalType === 'endurance') return '今天强调呼吸节奏和持续输出，保留一定余力。';
  return '先稳定完成动作，再逐步提升重量和次数。';
}

function parsePositiveInt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.round(value);
  if (typeof value !== 'string') return null;
  const parsed = Number.parseInt(value.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function toPerformanceRow(
  performed: ExercisePerformed,
  completionId: string,
  date: string
): PerformanceRow {
  return {
    id: performed.id,
    workoutCompletionId: completionId,
    name: performed.name,
    category: performed.category,
    sets: performed.sets,
    repsText: performed.reps_text,
    weightKg: performed.weight_value,
    completedDate: date,
  };
}

function prMetricLabel(metric: PRMetric): string {
  switch (metric) {
    case 'weight':
      return '重量';
    case 'e1rm':
      return '预估 1RM';
    case 'volume':
      return '训练容量';
  }
}

function formatPRValue(metric: PRMetric, value: number): string {
  if (metric === 'volume') {
    return `${Math.round(value)} kg`;
  }
  const formatted = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return `${formatted} kg`;
}

function tryParseJsonArray(rawValue: string | null): any[] {
  if (!rawValue) return [];
  try {
    const parsed = JSON.parse(rawValue);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function safeText(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed || looksCorrupted(trimmed)) return fallback;
  return trimmed;
}

function safeOptionalText(value: unknown): string | null {
  const text = safeText(value, '');
  return text || null;
}

function safeExerciseName(value: unknown): string {
  const text = safeText(value, '');
  return text || '训练动作';
}

function looksCorrupted(value: string): boolean {
  if (!value) return false;
  if (value.includes('�') || value.includes('锟')) return true;
  const suspiciousMatches = value.match(/[ÃÂ�¤]/g);
  if (suspiciousMatches && suspiciousMatches.length >= 2) return true;
  return /\\u[0-9a-fA-F]{4}/.test(value);
}

function defaultNoteForFocus(focusType: FocusType): string {
  switch (focusType) {
    case 'run':
      return '优先稳定配速和呼吸，最后再观察是否还有余力。';
    case 'recovery':
      return '今天以恢复疲劳和关节活动为主。';
    case 'rest':
      return '休息也是计划的一部分，优先休息和补水。';
    default:
      return '训练时先求动作稳定，再追求重量和次数。';
  }
}

function goalLabel(goalType: GoalProfile['goal_type']): string {
  switch (goalType) {
    case 'fat_loss':
      return '减脂';
    case 'muscle_gain':
      return '增肌';
    case 'endurance':
      return '耐力';
    case 'recomposition':
      return '体态重塑';
    case 'maintenance':
    default:
      return '维持';
  }
}

function suggestCalories(goalType: GoalProfile['goal_type'], focusType: FocusType): number {
  if (goalType === 'fat_loss') return focusType === 'run' ? 1900 : 1800;
  if (goalType === 'muscle_gain') return focusType === 'lower_body' ? 2500 : 2350;
  if (goalType === 'endurance') return focusType === 'run' ? 2300 : 2100;
  return 2100;
}

function formatFocusType(focusType: FocusType): string {
  switch (focusType) {
    case 'upper_body':
      return '上肢训练';
    case 'lower_body':
      return '下肢训练';
    case 'full_body':
      return '全身训练';
    case 'run':
      return '跑步';
    case 'recovery':
      return '恢复';
    case 'rest':
      return '休息';
    default:
      return '训练';
  }
}

function formatChineseDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  });
}

function formatDateRange(startDate: string, endDate: string): string {
  return `${formatChineseDate(startDate)} - ${formatChineseDate(endDate)}`;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F6FB' },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { backgroundColor: '#0F172A', paddingTop: 72, paddingHorizontal: 24, paddingBottom: 28 },
  title: { fontSize: 34, fontWeight: '800', color: '#F8FAFC', marginBottom: 10 },
  headerSubtitle: { fontSize: 16, lineHeight: 24, color: '#94A3B8' },
  section: { paddingHorizontal: 20, marginTop: 18 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTitleWrap: { flex: 1 },
  cardTitle: { fontSize: 22, fontWeight: '700', color: '#0F172A' },
  cardDate: { marginTop: 6, color: '#64748B', fontSize: 14 },
  cardSubtitle: { marginTop: 8, fontSize: 15, lineHeight: 23, color: '#475569' },
  cardNote: { marginTop: 14, fontSize: 15, lineHeight: 22, color: '#334155' },
  badge: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  badgeAi: { backgroundColor: '#DBEAFE' },
  badgeLocal: { backgroundColor: '#E2E8F0' },
  badgeText: { fontSize: 12, fontWeight: '700', color: '#1D4ED8' },
  generateButton: {
    minHeight: 56,
    backgroundColor: '#2563EB',
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
  },
  generateButtonDisabled: { opacity: 0.7 },
  generateButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  generateHint: { marginTop: 10, fontSize: 13, lineHeight: 20, color: '#64748B' },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  dayCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
  },
  dayCardToday: { borderWidth: 1.5, borderColor: '#2563EB' },
  dayInfo: { flex: 1, paddingRight: 12 },
  dayName: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  dayNameToday: { color: '#1D4ED8' },
  dayFocus: { marginTop: 6, fontSize: 15, fontWeight: '600', color: '#334155' },
  dayMeta: { marginTop: 6, fontSize: 13, lineHeight: 20, color: '#64748B' },
  dayHint: { marginTop: 8, fontSize: 13, lineHeight: 20, color: '#475569' },
  emptyState: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 22 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  emptyText: { marginTop: 8, fontSize: 14, lineHeight: 22, color: '#64748B' },
  modalContainer: { flex: 1, backgroundColor: '#F3F6FB' },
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
  modalAction: { fontSize: 16, fontWeight: '600', color: '#2563EB' },
  skipAction: { color: '#DC2626' },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  modalContent: { flex: 1 },
  modalContentInner: { padding: 20, paddingBottom: 36 },
  detailTitle: { fontSize: 28, fontWeight: '800', color: '#0F172A' },
  dayCoachNote: { marginTop: 10, fontSize: 15, lineHeight: 23, color: '#475569' },
  detailMetaWrap: { flexDirection: 'row', gap: 12, marginTop: 18, marginBottom: 8 },
  detailMetaCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16 },
  detailMetaLabel: { fontSize: 13, color: '#64748B' },
  detailMetaValue: { marginTop: 8, fontSize: 20, fontWeight: '700', color: '#0F172A' },
  runTargetCard: { marginTop: 16, backgroundColor: '#DBEAFE', borderRadius: 18, padding: 16 },
  runTargetTitle: { fontSize: 14, fontWeight: '700', color: '#1D4ED8' },
  runTargetText: { marginTop: 6, fontSize: 15, lineHeight: 22, color: '#1E3A8A' },
  itemCard: { marginTop: 16, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18 },
  itemTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  itemPlanMeta: { marginTop: 8, fontSize: 14, lineHeight: 20, color: '#475569' },
  itemHint: { marginTop: 8, fontSize: 13, lineHeight: 20, color: '#64748B' },
  fillChip: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DBEAFE',
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  fillChipText: { marginLeft: 6, fontSize: 13, fontWeight: '600', color: '#1D4ED8' },
  inlineInputs: { flexDirection: 'row', gap: 12, marginTop: 14 },
  inlineField: { flex: 1, marginTop: 14 },
  inputLabel: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 8 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    lineHeight: 20,
    color: '#0F172A',
    textAlignVertical: 'center',
  },
  inputArea: { minHeight: 90, textAlignVertical: 'top', paddingTop: 14 },
  summaryCard: { marginTop: 18, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18 },
  summaryTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 10 },
  summaryInput: { minHeight: 110, textAlignVertical: 'top', paddingTop: 14 },
  saveButton: {
    marginTop: 18,
    minHeight: 56,
    borderRadius: 20,
    backgroundColor: '#2563EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
