import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../src/database/services';
import {
  Button,
  Header,
  InputField,
  OptionSelector,
  SectionTitle,
} from '../../src/shared/components';
import { NumericWheel, WheelPicker } from '../../src/shared/components/InputControls';
import { clampValue } from '../../src/shared/components/inputMath';
import { EQUIPMENT_OPTIONS, SEX_OPTIONS } from '../../src/features/onboarding';

const CURRENT_YEAR = new Date().getFullYear();
const BIRTH_YEARS = Array.from({ length: CURRENT_YEAR - 1940 + 1 }, (_, i) => String(1940 + i));

const SEX_LABELS: Record<string, string> = { Male: '男', Female: '女', Other: '其他' };
const EQUIPMENT_LABELS: Record<string, string> = {
  'None (Bodyweight only)': '无器械（自重训练）',
  'Basic (Dumbbells)': '基础（哑铃）',
  'Full Gym': '健身房',
  'Home Gym': '家庭健身房',
};
const LEVEL_OPTIONS = [
  { label: '初级', value: 'beginner' },
  { label: '中级', value: 'intermediate' },
  { label: '高级', value: 'advanced' },
];

export default function ProfileScreen() {
  const [profile, setProfile] = useState<any>(null);
  const [baseline, setBaseline] = useState<any>(null);
  const [nickname, setNickname] = useState('');
  const [sex, setSex] = useState('');
  const [birthYear, setBirthYear] = useState(CURRENT_YEAR - 25);
  const [height, setHeight] = useState(0);
  const [trainingLevel, setTrainingLevel] = useState('');
  const [equipment, setEquipment] = useState('');
  const [injuryNotes, setInjuryNotes] = useState('');
  const [schedule, setSchedule] = useState('');
  const [currentWeight, setCurrentWeight] = useState(0);
  const [waist, setWaist] = useState(0);
  const [bodyFat, setBodyFat] = useState(0);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    const services = getServices();
    const nextProfile = await services.userProfile.ensurePrimaryProfile();
    const nextBaseline = await services.bodyBaseline.getLatest(nextProfile.id);

    setProfile(nextProfile);
    setBaseline(nextBaseline);
    setNickname(nextProfile.nickname || '');
    setSex(nextProfile.sex || '');
    setBirthYear(nextProfile.birth_year ?? CURRENT_YEAR - 25);
    setHeight(nextProfile.height_cm ?? 0);
    setTrainingLevel(nextProfile.training_level || '');
    setEquipment(nextProfile.equipment_access || '');
    setInjuryNotes(nextProfile.injury_notes || '');
    setSchedule(nextProfile.schedule_constraints || '');
    setCurrentWeight(nextBaseline?.weight_kg ?? 0);
    setWaist(nextBaseline?.waist_cm ?? 0);
    setBodyFat(nextBaseline?.body_fat_pct ?? 0);
  }

  async function handleSave() {
    if (!profile) {
      return;
    }
    setSaving(true);
    try {
      const services = getServices();

      await services.userProfile.update(profile.id, {
        nickname: nickname || null,
        sex: sex || null,
        birth_year: birthYear || null,
        height_cm: height > 0 ? height : null,
        training_level: trainingLevel || null,
        equipment_access: equipment || null,
        injury_notes: injuryNotes || null,
        schedule_constraints: schedule || null,
      });

      const baselinePayload = {
        user_id: profile.id,
        weight_kg: currentWeight > 0 ? currentWeight : null,
        waist_cm: waist > 0 ? waist : null,
        chest_cm: baseline?.chest_cm ?? null,
        hip_cm: baseline?.hip_cm ?? null,
        arm_cm: baseline?.arm_cm ?? null,
        thigh_cm: baseline?.thigh_cm ?? null,
        body_fat_pct: bodyFat > 0 ? bodyFat : null,
        resting_heart_rate: baseline?.resting_heart_rate ?? null,
        notes: baseline?.notes ?? null,
      };

      if (baseline) {
        await services.bodyBaseline.update(baseline.id, baselinePayload);
      } else if (
        baselinePayload.weight_kg ||
        baselinePayload.waist_cm ||
        baselinePayload.body_fat_pct
      ) {
        await services.bodyBaseline.create(baselinePayload);
      }

      Alert.alert('保存成功', '身体资料已更新，主页会同步显示新的状态。');
      loadData();
    } catch (error: any) {
      Alert.alert('保存失败', error.message || '请稍后重试。');
    } finally {
      setSaving(false);
    }
  }

  const birthYearIndex = clampValue(birthYear - 1940, 0, BIRTH_YEARS.length - 1);

  return (
    <ScrollView style={styles.container}>
      <Header title="个人资料" showBack />
      <View style={styles.content}>
        <SectionTitle>基础信息</SectionTitle>
        <Text style={styles.sectionHint}>这里只做轻量建档，不要求第一次把所有内容填满。</Text>
        <InputField
          label="昵称"
          value={nickname}
          onChangeText={setNickname}
          placeholder="例如：小林"
        />

        <Text style={styles.fieldLabel}>性别</Text>
        <OptionSelector
          options={SEX_OPTIONS.map(v => ({ label: SEX_LABELS[v] || v, value: v }))}
          selected={sex}
          onSelect={setSex}
        />

        <Text style={styles.fieldLabel}>出生年份</Text>
        <WheelPicker
          items={BIRTH_YEARS}
          selectedIndex={birthYearIndex}
          onSelect={index => setBirthYear(1940 + index)}
        />

        <Text style={styles.fieldLabel}>身高（cm）</Text>
        <NumericWheel
          value={height}
          onChange={setHeight}
          min={100}
          max={250}
          step={1}
          suffix="cm"
        />

        <SectionTitle style={styles.sectionSpacing}>身体基础信息</SectionTitle>
        <Text style={styles.sectionHint}>
          参考成熟运动软件的做法，先记录最关键的几项，后面再逐步完善。
        </Text>
        <Text style={styles.fieldLabel}>当前体重（kg）</Text>
        <NumericWheel
          value={currentWeight}
          onChange={setCurrentWeight}
          min={20}
          max={300}
          step={0.5}
          decimals={1}
          suffix="kg"
        />
        <Text style={styles.fieldLabel}>腰围（cm）</Text>
        <NumericWheel value={waist} onChange={setWaist} min={40} max={200} step={1} suffix="cm" />
        <Text style={styles.fieldLabel}>体脂率（%）</Text>
        <NumericWheel
          value={bodyFat}
          onChange={setBodyFat}
          min={0}
          max={60}
          step={0.5}
          decimals={1}
          suffix="%"
        />

        <SectionTitle style={styles.sectionSpacing}>训练背景</SectionTitle>
        <Text style={styles.fieldLabel}>训练水平</Text>
        <OptionSelector
          options={LEVEL_OPTIONS}
          selected={trainingLevel}
          onSelect={setTrainingLevel}
        />
        <Text style={styles.fieldLabel}>可用器械</Text>
        <OptionSelector
          options={EQUIPMENT_OPTIONS.map(v => ({ label: EQUIPMENT_LABELS[v] || v, value: v }))}
          selected={equipment}
          onSelect={setEquipment}
        />
        <InputField
          label="伤病或限制"
          value={injuryNotes}
          onChangeText={setInjuryNotes}
          placeholder="例如：膝盖旧伤，避免高冲击动作"
          multiline
          numberOfLines={4}
        />
        <InputField
          label="时间安排"
          value={schedule}
          onChangeText={setSchedule}
          placeholder="例如：工作日晚上 8 点后，周末上午可训练"
          multiline
          numberOfLines={4}
        />

        <Button
          title={saving ? '保存中...' : '保存资料'}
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
  sectionHint: { fontSize: 13, lineHeight: 19, color: '#64748B', marginBottom: 14 },
  fieldLabel: { fontSize: 14, fontWeight: '500', color: '#6B7280', marginBottom: 8, marginTop: 4 },
  sectionSpacing: { marginTop: 12 },
  saveButton: { marginTop: 20 },
});
