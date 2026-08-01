import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  completeOnboarding,
  GOAL_OPTIONS,
  EQUIPMENT_OPTIONS,
  SEX_OPTIONS,
  TRAINING_DAY_OPTIONS,
} from '../../src/features/onboarding';
import { AIProvider, PROVIDERS } from '../../src/database/services/aiService';
import { Stepper, WheelPicker } from '../../src/shared/components/InputControls';
import { clampValue } from '../../src/shared/components/inputMath';

const GOAL_LABELS: Record<string, string> = {
  fat_loss: '减脂',
  muscle_gain: '增肌',
  endurance: '耐力',
  maintenance: '维持',
  recomposition: '身体重组',
};
const EQUIPMENT_LABELS: Record<string, string> = {
  'None (Bodyweight only)': '无器械（自重训练）',
  'Basic (Dumbbells)': '基础（哑铃）',
  'Full Gym': '健身房',
  'Home Gym': '家庭健身房',
};
const SEX_LABELS: Record<string, string> = { Male: '男', Female: '女', Other: '其他' };

const CURRENT_YEAR = new Date().getFullYear();
const BIRTH_YEARS = Array.from({ length: CURRENT_YEAR - 1940 + 1 }, (_, i) => String(1940 + i));

// 单一数据源：从 aiService.PROVIDERS 派生，避免与设置页的预设模型/地址不一致。
const AI_PROVIDERS = (
  Object.entries(PROVIDERS) as [AIProvider, (typeof PROVIDERS)[AIProvider]][]
).map(([id, provider]) => ({
  id,
  name: provider.name,
  desc: provider.supportsImage ? '支持图片识别' : '仅文字，不支持图片',
  url: provider.baseUrl,
  model: provider.model,
  image: provider.supportsImage,
}));

export default function OnboardingScreen() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [nickname, setNickname] = useState('');
  const [sex, setSex] = useState('');
  const [birthYear, setBirthYear] = useState(CURRENT_YEAR - 25);
  const [height, setHeight] = useState(0);
  const [weight, setWeight] = useState(0);
  const [waist, setWaist] = useState(0);
  const [bodyFat, setBodyFat] = useState(0);
  const [goalType, setGoalType] = useState('');
  const [targetWeight, setTargetWeight] = useState(0);
  const [trainingDays, setTrainingDays] = useState(0);
  const [equipment, setEquipment] = useState('');
  const [aiProvider, setAiProvider] = useState('');
  const [aiApiKey, setAiApiKey] = useState('');

  const STEPS_CN = [
    { title: '欢迎', description: '开始你的健身之旅' },
    { title: '基本资料', description: '告诉我们关于你' },
    { title: '身体数据', description: '你当前的身体指标' },
    { title: '目标', description: '你想达成什么' },
    { title: '日程', description: '你的时间和设备' },
    { title: 'AI 设置', description: '配置你的 AI 助手' },
  ];

  const handleFinish = async () => {
    setSaving(true);
    const selectedProv = AI_PROVIDERS.find(p => p.id === aiProvider);
    const result = await completeOnboarding({
      nickname,
      sex,
      birthYear,
      height,
      weight,
      waist,
      bodyFat,
      goalType,
      targetWeight,
      trainingDays,
      equipment,
      aiBaseUrl: selectedProv?.url || '',
      aiModelName: selectedProv?.model || '',
      aiApiKey,
    });
    setSaving(false);
    if (result.success) {
      router.replace('/(tabs)');
    } else {
      Alert.alert('保存失败', result.error || '请重试。');
    }
  };

  const canProceed = () => {
    switch (step) {
      case 0:
        return true;
      case 1:
        return nickname.length > 0;
      case 2:
        return true;
      case 3:
        return goalType.length > 0;
      default:
        return true;
    }
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <View style={styles.stepContent}>
            <Ionicons name="fitness" size={80} color="#3B82F6" />
            <Text style={styles.welcomeTitle}>欢迎使用 健身追踪</Text>
            <Text style={styles.welcomeText}>你的 AI 智能健身助手，让我们开始吧！</Text>
          </View>
        );
      case 1:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.inputLabel}>昵称 *</Text>
            <TextInput
              style={styles.input}
              placeholder="请输入昵称"
              value={nickname}
              onChangeText={setNickname}
            />
            <Text style={styles.inputLabel}>性别</Text>
            <View style={styles.optionsRow}>
              {SEX_OPTIONS.map(option => (
                <TouchableOpacity
                  key={option}
                  style={[styles.optionButton, sex === option && styles.optionSelected]}
                  onPress={() => setSex(option)}
                >
                  <Text style={[styles.optionText, sex === option && styles.optionTextSelected]}>
                    {SEX_LABELS[option]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.inputLabel}>出生年份</Text>
            <WheelPicker
              items={BIRTH_YEARS}
              selectedIndex={clampValue(birthYear - 1940, 0, BIRTH_YEARS.length - 1)}
              onSelect={index => setBirthYear(1940 + index)}
            />
            <Text style={styles.inputLabel}>身高 (cm)</Text>
            <Stepper value={height} onChange={setHeight} step={1} min={100} max={250} suffix="cm" />
          </View>
        );
      case 2:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.inputLabel}>当前体重 (kg)</Text>
            <Stepper
              value={weight}
              onChange={setWeight}
              step={0.5}
              decimals={1}
              min={0}
              max={300}
              suffix="kg"
            />
            <Text style={styles.inputLabel}>腰围 (cm)</Text>
            <Stepper value={waist} onChange={setWaist} step={1} min={0} max={200} suffix="cm" />
            <Text style={styles.inputLabel}>体脂率 %（可选）</Text>
            <Stepper
              value={bodyFat}
              onChange={setBodyFat}
              step={0.5}
              decimals={1}
              min={0}
              max={60}
              suffix="%"
            />
          </View>
        );
      case 3:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.inputLabel}>主要目标 *</Text>
            <View style={styles.optionsColumn}>
              {GOAL_OPTIONS.map(goal => (
                <TouchableOpacity
                  key={goal.id}
                  style={[styles.goalOption, goalType === goal.id && styles.goalSelected]}
                  onPress={() => setGoalType(goal.id)}
                >
                  <Text style={[styles.goalText, goalType === goal.id && styles.goalTextSelected]}>
                    {GOAL_LABELS[goal.id]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.inputLabel}>目标体重 (kg)</Text>
            <Stepper
              value={targetWeight}
              onChange={setTargetWeight}
              step={0.5}
              decimals={1}
              min={0}
              max={300}
              suffix="kg"
            />
          </View>
        );
      case 4:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.inputLabel}>每周训练天数</Text>
            <View style={styles.optionsRow}>
              {TRAINING_DAY_OPTIONS.map(days => (
                <TouchableOpacity
                  key={days}
                  style={[styles.dayOption, trainingDays === days && styles.daySelected]}
                  onPress={() => setTrainingDays(days)}
                >
                  <Text style={[styles.dayText, trainingDays === days && styles.dayTextSelected]}>
                    {days}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.inputLabel}>器械设备</Text>
            <View style={styles.optionsColumn}>
              {EQUIPMENT_OPTIONS.map(equip => (
                <TouchableOpacity
                  key={equip}
                  style={[styles.goalOption, equipment === equip && styles.goalSelected]}
                  onPress={() => setEquipment(equip)}
                >
                  <Text style={[styles.goalText, equipment === equip && styles.goalTextSelected]}>
                    {EQUIPMENT_LABELS[equip]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );
      case 5:
        return (
          <View style={styles.stepContent}>
            <Text style={styles.inputLabel}>选择 AI 模型</Text>
            {AI_PROVIDERS.map(prov => (
              <TouchableOpacity
                key={prov.id}
                style={[
                  styles.aiProviderOption,
                  aiProvider === prov.id && styles.aiProviderSelected,
                ]}
                onPress={() => setAiProvider(prov.id)}
              >
                <Text
                  style={[
                    styles.aiProviderName,
                    aiProvider === prov.id && styles.aiProviderNameSelected,
                  ]}
                >
                  {prov.name}
                </Text>
                <Text style={styles.aiProviderDesc}>{prov.desc}</Text>
                {aiProvider === prov.id && (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color="#3B82F6"
                    style={{ position: 'absolute', right: 16, top: 16 }}
                  />
                )}
              </TouchableOpacity>
            ))}
            {aiProvider && (
              <>
                <Text style={styles.inputLabel}>API 密钥</Text>
                <TextInput
                  style={styles.input}
                  placeholder="sk-..."
                  value={aiApiKey}
                  onChangeText={setAiApiKey}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={styles.helperText}>安全存储在你的设备上</Text>
              </>
            )}
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.stepIndicator}>
          第 {step + 1} 步，共 {STEPS_CN.length} 步
        </Text>
        <Text style={styles.stepTitle}>{STEPS_CN[step].title}</Text>
      </View>
      <ScrollView style={styles.content}>{renderStep()}</ScrollView>
      <View style={styles.footer}>
        {step > 0 && (
          <TouchableOpacity style={styles.backButton} onPress={() => setStep(step - 1)}>
            <Text style={styles.backButtonText}>上一步</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.nextButton, !canProceed() && styles.nextButtonDisabled]}
          onPress={() => {
            if (step < STEPS_CN.length - 1) setStep(step + 1);
            else handleFinish();
          }}
          disabled={!canProceed() || saving}
        >
          <Text style={styles.nextButtonText}>
            {saving ? '保存中...' : step === STEPS_CN.length - 1 ? '开始使用' : '下一步'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { padding: 20, paddingTop: 60, backgroundColor: '#3B82F6' },
  stepIndicator: { fontSize: 14, color: '#E0E7FF' },
  stepTitle: { fontSize: 28, fontWeight: 'bold', color: '#FFFFFF', marginTop: 4 },
  content: { flex: 1, padding: 20 },
  stepContent: { flex: 1 },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    textAlign: 'center',
    marginTop: 20,
  },
  welcomeText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 24,
  },
  inputLabel: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8, marginTop: 16 },
  input: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  helperText: { fontSize: 12, color: '#9CA3AF', marginTop: 4 },
  optionsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  optionButton: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    width: '31%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  optionSelected: { backgroundColor: '#3B82F6', borderColor: '#3B82F6' },
  optionText: { fontSize: 14, color: '#374151' },
  optionTextSelected: { color: '#FFFFFF', fontWeight: '600' },
  optionsColumn: { gap: 8 },
  goalOption: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  goalSelected: { backgroundColor: '#EBF5FF', borderColor: '#3B82F6' },
  goalText: { fontSize: 16, color: '#374151' },
  goalTextSelected: { color: '#3B82F6', fontWeight: '600' },
  dayOption: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    width: '23%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  daySelected: { backgroundColor: '#3B82F6', borderColor: '#3B82F6' },
  dayText: { fontSize: 18, fontWeight: '600', color: '#374151' },
  dayTextSelected: { color: '#FFFFFF' },
  footer: { padding: 20, flexDirection: 'row', justifyContent: 'space-between' },
  backButton: {
    padding: 16,
    borderRadius: 12,
    width: '48%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  backButtonText: { color: '#3B82F6', fontSize: 16, fontWeight: '600' },
  nextButton: {
    backgroundColor: '#3B82F6',
    padding: 16,
    borderRadius: 12,
    width: '48%',
    alignItems: 'center',
  },
  nextButtonDisabled: { backgroundColor: '#9CA3AF' },
  nextButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  aiProviderOption: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    marginBottom: 8,
  },
  aiProviderSelected: { borderColor: '#3B82F6', backgroundColor: '#EBF5FF' },
  aiProviderName: { fontSize: 16, fontWeight: '600', color: '#1F2937' },
  aiProviderNameSelected: { color: '#3B82F6' },
  aiProviderDesc: { fontSize: 13, color: '#6B7280', marginTop: 4 },
});
