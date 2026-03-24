import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { getServices } from '../../src/database/services';
import { Button, Header, InputField, SectionTitle } from '../../src/shared/components';

export default function ProfileScreen() {
  const [profile, setProfile] = useState<any>(null);
  const [baseline, setBaseline] = useState<any>(null);
  const [nickname, setNickname] = useState('');
  const [sex, setSex] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [height, setHeight] = useState('');
  const [trainingLevel, setTrainingLevel] = useState('');
  const [equipment, setEquipment] = useState('');
  const [injuryNotes, setInjuryNotes] = useState('');
  const [schedule, setSchedule] = useState('');
  const [currentWeight, setCurrentWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => {
    loadData();
  }, []));

  async function loadData() {
    const services = getServices();
    const nextProfile = await services.userProfile.ensurePrimaryProfile();
    const nextBaseline = await services.bodyBaseline.getLatest(nextProfile.id);

    setProfile(nextProfile);
    setBaseline(nextBaseline);
    setNickname(nextProfile.nickname || '');
    setSex(nextProfile.sex || '');
    setBirthYear(nextProfile.birth_year?.toString() || '');
    setHeight(nextProfile.height_cm?.toString() || '');
    setTrainingLevel(nextProfile.training_level || '');
    setEquipment(nextProfile.equipment_access || '');
    setInjuryNotes(nextProfile.injury_notes || '');
    setSchedule(nextProfile.schedule_constraints || '');
    setCurrentWeight(nextBaseline?.weight_kg?.toString() || '');
    setWaist(nextBaseline?.waist_cm?.toString() || '');
    setBodyFat(nextBaseline?.body_fat_pct?.toString() || '');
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
        birth_year: birthYear ? parseInt(birthYear, 10) : null,
        height_cm: height ? Number.parseFloat(height) : null,
        training_level: trainingLevel || null,
        equipment_access: equipment || null,
        injury_notes: injuryNotes || null,
        schedule_constraints: schedule || null,
      });

      const baselinePayload = {
        user_id: profile.id,
        weight_kg: currentWeight ? Number.parseFloat(currentWeight) : null,
        waist_cm: waist ? Number.parseFloat(waist) : null,
        chest_cm: baseline?.chest_cm ?? null,
        hip_cm: baseline?.hip_cm ?? null,
        arm_cm: baseline?.arm_cm ?? null,
        thigh_cm: baseline?.thigh_cm ?? null,
        body_fat_pct: bodyFat ? Number.parseFloat(bodyFat) : null,
        resting_heart_rate: baseline?.resting_heart_rate ?? null,
        notes: baseline?.notes ?? null,
      };

      if (baseline) {
        await services.bodyBaseline.update(baseline.id, baselinePayload);
      } else if (baselinePayload.weight_kg || baselinePayload.waist_cm || baselinePayload.body_fat_pct) {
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

  return (
    <ScrollView style={styles.container}>
      <Header title="个人资料" showBack />
      <View style={styles.content}>
        <SectionTitle>基础信息</SectionTitle>
        <Text style={styles.sectionHint}>这里只做轻量建档，不要求第一次把所有内容填满。</Text>
        <InputField label="昵称" value={nickname} onChangeText={setNickname} placeholder="例如：小林" />
        <InputField label="性别" value={sex} onChangeText={setSex} placeholder="男 / 女 / 其他" />
        <InputField label="出生年份" value={birthYear} onChangeText={setBirthYear} placeholder="1995" keyboardType="numeric" />
        <InputField label="身高（cm）" value={height} onChangeText={setHeight} placeholder="175" keyboardType="numeric" />

        <SectionTitle style={styles.sectionSpacing}>身体基础信息</SectionTitle>
        <Text style={styles.sectionHint}>参考成熟运动软件的做法，先记录最关键的几项，后面再逐步完善。</Text>
        <InputField label="当前体重（kg）" value={currentWeight} onChangeText={setCurrentWeight} placeholder="72.5" keyboardType="numeric" />
        <InputField label="腰围（cm）" value={waist} onChangeText={setWaist} placeholder="82" keyboardType="numeric" />
        <InputField label="体脂率（%）" value={bodyFat} onChangeText={setBodyFat} placeholder="18" keyboardType="numeric" />

        <SectionTitle style={styles.sectionSpacing}>训练背景</SectionTitle>
        <InputField label="训练水平" value={trainingLevel} onChangeText={setTrainingLevel} placeholder="beginner / intermediate / advanced" />
        <InputField label="可用器械" value={equipment} onChangeText={setEquipment} placeholder="家用哑铃、健身房、徒手等" />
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

        <Button title={saving ? '保存中...' : '保存资料'} onPress={handleSave} disabled={saving} style={styles.saveButton} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 36 },
  sectionHint: { fontSize: 13, lineHeight: 19, color: '#64748B', marginBottom: 14 },
  sectionSpacing: { marginTop: 12 },
  saveButton: { marginTop: 20 },
});
