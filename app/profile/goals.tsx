import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { getServices } from '../../src/database/services';
import { Button, Header, InputField, SectionTitle } from '../../src/shared/components';

const GOALS = [
  { id: 'fat_loss', title: '减脂', icon: 'flame', description: '优先控制体脂，保住力量和肌肉量。' },
  { id: 'muscle_gain', title: '增肌', icon: 'barbell', description: '增加肌肉围度与力量表现。' },
  { id: 'endurance', title: '耐力', icon: 'heart', description: '提升跑步和心肺能力。' },
  { id: 'maintenance', title: '维持', icon: 'shield-checkmark', description: '维持目前的身体状态和训练节奏。' },
  { id: 'recomposition', title: '体态重组', icon: 'sync', description: '兼顾减脂和增肌，逐步改善体态。' },
];

export default function GoalsScreen() {
  const router = useRouter();
  const [selectedGoal, setSelectedGoal] = useState('');
  const [targetWeight, setTargetWeight] = useState('');
  const [weeklyChange, setWeeklyChange] = useState('');
  const [calorieTarget, setCalorieTarget] = useState('');
  const [proteinTarget, setProteinTarget] = useState('');
  const [waterTarget, setWaterTarget] = useState('');
  const [existingGoal, setExistingGoal] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => {
    loadData();
  }, []));

  async function loadData() {
    const services = getServices();
    const profile = await services.userProfile.ensurePrimaryProfile();
    const goal = await services.goalProfile.getActive(profile.id);

    if (!goal) {
      setExistingGoal(null);
      return;
    }

    setExistingGoal(goal);
    setSelectedGoal(goal.goal_type);
    setTargetWeight(goal.target_weight_kg?.toString() || '');
    setWeeklyChange(goal.weekly_weight_change_target?.toString() || '');
    setCalorieTarget(goal.target_calorie_strategy || '');
    setProteinTarget(goal.target_protein_g?.toString() || '');
    setWaterTarget(goal.target_water_ml?.toString() || '');
  }

  async function handleSave() {
    if (!selectedGoal) {
      Alert.alert('还不能保存', '请先选择一个主要训练目标。');
      return;
    }

    setSaving(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.ensurePrimaryProfile();

      if (existingGoal) {
        await services.goalProfile.deactivate(existingGoal.id);
      }

      await services.goalProfile.create({
        user_id: profile.id,
        goal_type: selectedGoal as any,
        target_weight_kg: targetWeight ? Number.parseFloat(targetWeight) : null,
        weekly_weight_change_target: weeklyChange ? Number.parseFloat(weeklyChange) : null,
        target_date: null,
        target_calorie_strategy: calorieTarget || null,
        target_protein_g: proteinTarget ? Number.parseFloat(proteinTarget) : null,
        target_water_ml: waterTarget ? Number.parseFloat(waterTarget) : 2500,
        notes: null,
        is_active: 1,
      });

      Alert.alert('目标已保存', '主页和计划页会按这个目标更新建议。');
      router.back();
    } catch (error: any) {
      Alert.alert('保存失败', error.message || '请稍后重试。');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.container}>
      <Header title="目标设置" showBack />
      <View style={styles.content}>
        <SectionTitle>主要目标</SectionTitle>
        <Text style={styles.description}>先定方向，再决定训练强度、跑量和营养目标。</Text>
        {GOALS.map((goal) => (
          <TouchableOpacity
            key={goal.id}
            style={[styles.goalCard, selectedGoal === goal.id && styles.goalCardSelected]}
            onPress={() => setSelectedGoal(goal.id)}
          >
            <View style={[styles.goalIcon, selectedGoal === goal.id && styles.goalIconSelected]}>
              <Ionicons name={goal.icon as any} size={24} color={selectedGoal === goal.id ? '#FFFFFF' : '#2563EB'} />
            </View>
            <View style={styles.goalInfo}>
              <Text style={[styles.goalTitle, selectedGoal === goal.id && styles.goalTitleSelected]}>{goal.title}</Text>
              <Text style={styles.goalDescription}>{goal.description}</Text>
            </View>
            {selectedGoal === goal.id ? <Ionicons name="checkmark-circle" size={24} color="#2563EB" /> : null}
          </TouchableOpacity>
        ))}

        <SectionTitle style={styles.sectionSpacing}>目标细节</SectionTitle>
        <InputField label="目标体重（kg）" value={targetWeight} onChangeText={setTargetWeight} placeholder="70" keyboardType="numeric" />
        <InputField label="每周体重变化（kg）" value={weeklyChange} onChangeText={setWeeklyChange} placeholder="-0.5" keyboardType="numeric" />

        <SectionTitle style={styles.sectionSpacing}>营养与恢复目标</SectionTitle>
        <InputField label="每日热量目标" value={calorieTarget} onChangeText={setCalorieTarget} placeholder="1900" keyboardType="numeric" />
        <InputField label="每日蛋白质目标（g）" value={proteinTarget} onChangeText={setProteinTarget} placeholder="140" keyboardType="numeric" />
        <InputField label="每日饮水目标（ml）" value={waterTarget} onChangeText={setWaterTarget} placeholder="2500" keyboardType="numeric" />

        <Button title={saving ? '保存中...' : '保存目标'} onPress={handleSave} disabled={saving} style={styles.saveButton} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 36 },
  description: { fontSize: 14, lineHeight: 20, color: '#64748B', marginBottom: 16 },
  goalCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  goalCardSelected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  goalIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  goalIconSelected: { backgroundColor: '#2563EB' },
  goalInfo: { flex: 1 },
  goalTitle: { fontSize: 16, fontWeight: '600', color: '#0F172A' },
  goalTitleSelected: { color: '#2563EB' },
  goalDescription: { marginTop: 4, fontSize: 13, lineHeight: 18, color: '#64748B' },
  sectionSpacing: { marginTop: 12 },
  saveButton: { marginTop: 22 },
});
