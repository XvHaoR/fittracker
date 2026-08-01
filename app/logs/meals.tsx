import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { getServices } from '../../src/database/services';
import { getToday } from '../../src/shared/utils';
import { FoodEntry } from '../../src/shared/types/database';
import { DEFAULT_CALORIE_GOAL } from '../../src/shared/constants';
import { resolveNutritionTargets } from '../../src/shared/utils/goals';
import { PROVIDERS } from '../../src/database/services/aiService';
import { NumericWheel } from '../../src/shared/components/InputControls';

const MEAL_OPTIONS: { value: FoodEntry['meal_type']; label: string }[] = [
  { value: 'breakfast', label: '早餐' },
  { value: 'lunch', label: '午餐' },
  { value: 'dinner', label: '晚餐' },
  { value: 'snack', label: '加餐' },
];

export default function MealsScreen() {
  const router = useRouter();
  const [meals, setMeals] = useState<FoodEntry[]>([]);
  const [totalCalories, setTotalCalories] = useState(0);
  const [totalProtein, setTotalProtein] = useState(0);
  const [totalCarbs, setTotalCarbs] = useState(0);
  const [totalFat, setTotalFat] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [mealType, setMealType] = useState<FoodEntry['meal_type']>('breakfast');
  const [mealName, setMealName] = useState('');
  const [mealCalories, setMealCalories] = useState(0);
  const [mealProtein, setMealProtein] = useState(0);
  const [mealCarbs, setMealCarbs] = useState(0);
  const [mealFat, setMealFat] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [calorieGoal, setCalorieGoal] = useState(DEFAULT_CALORIE_GOAL);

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
      const today = getToday();
      const [mealsData, calories, goalProfile] = await Promise.all([
        services.foodEntry.getByDate(profile.id, today),
        services.foodEntry.getTotalCaloriesByDate(profile.id, today),
        services.goalProfile.getActive(profile.id),
      ]);

      setMeals(mealsData);
      setTotalCalories(calories);
      setCalorieGoal(resolveNutritionTargets(goalProfile).calorieGoal);
      setTotalProtein(mealsData.reduce((sum, meal) => sum + (meal.protein_g || 0), 0));
      setTotalCarbs(mealsData.reduce((sum, meal) => sum + (meal.carbs_g || 0), 0));
      setTotalFat(mealsData.reduce((sum, meal) => sum + (meal.fat_g || 0), 0));
    } catch (error: any) {
      Alert.alert('加载失败', error?.message || '饮食记录读取失败。');
    } finally {
      setLoading(false);
    }
  }

  function resetMealForm() {
    setMealType('breakfast');
    setMealName('');
    setMealCalories(0);
    setMealProtein(0);
    setMealCarbs(0);
    setMealFat(0);
    setPhotoUri(null);
  }

  function openManualAdd() {
    resetMealForm();
    setShowAddModal(true);
  }

  async function pickAndAnalyzePhoto(source: 'camera' | 'library') {
    const services = getServices();
    const settings = await services.ai.getSettings();

    if (!settings) {
      Alert.alert('未配置 AI', '请先到“我的 > AI 设置”中完成服务商和模型配置。');
      return;
    }

    const provider = PROVIDERS[settings.provider];
    if (!provider.supportsImage) {
      Alert.alert(
        '当前服务不支持图片识别',
        `${provider.name} 当前不支持食物图片识别，请切换到支持多模态的模型。`
      );
      return;
    }

    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('没有权限', source === 'camera' ? '请允许相机权限。' : '请允许访问相册。');
      return;
    }

    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      base64: true,
      quality: 0.8,
      allowsEditing: false,
    };

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);

    if (result.canceled || !result.assets?.[0]?.base64) {
      return;
    }

    setAnalyzing(true);
    try {
      const analysis = await services.ai.analyzeImage(result.assets[0].base64);
      setMealName(analysis.description || 'AI 识别餐食');
      setMealCalories(analysis.calories ?? 0);
      setMealProtein(analysis.protein ?? 0);
      setMealCarbs(analysis.carbs ?? 0);
      setMealFat(analysis.fat ?? 0);
      setPhotoUri(result.assets[0].uri);
      setShowAddModal(true);
    } catch (error: any) {
      Alert.alert('识别失败', error?.message || '图片识别失败，请稍后再试。');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleAddMeal() {
    if (!mealName.trim() && mealCalories <= 0) {
      Alert.alert('信息不完整', '至少填写食物名称或热量。');
      return;
    }

    try {
      const services = getServices();
      const profile = await services.userProfile.ensurePrimaryProfile();
      await services.foodEntry.create({
        user_id: profile.id,
        eaten_at: new Date().toISOString(),
        meal_type: mealType,
        total_calories_kcal: mealCalories > 0 ? mealCalories : null,
        protein_g: mealProtein > 0 ? mealProtein : null,
        carbs_g: mealCarbs > 0 ? mealCarbs : null,
        fat_g: mealFat > 0 ? mealFat : null,
        source_type: photoUri ? 'ai_confirmed' : 'manual',
        note: mealName.trim() || null,
        photo_uri: photoUri,
      });

      setShowAddModal(false);
      resetMealForm();
      await loadData();
    } catch (error: any) {
      Alert.alert('保存失败', error?.message || '请稍后再试。');
    }
  }

  function handleDeleteMeal(id: string) {
    Alert.alert('删除记录', '确定删除这条饮食记录吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            const services = getServices();
            await services.foodEntry.delete(id);
            await loadData();
          } catch (error: any) {
            Alert.alert('删除失败', error?.message || '请稍后再试。');
          }
        },
      },
    ]);
  }

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#F59E0B" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.title}>饮食记录</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>今日热量</Text>
            <Text style={styles.summaryValue}>
              {Math.round(totalCalories)} / {calorieGoal}
            </Text>
          </View>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min((totalCalories / calorieGoal) * 100, 100)}%` },
              ]}
            />
          </View>
          <View style={styles.macroRow}>
            <MacroItem label="蛋白质" value={`${Math.round(totalProtein)}g`} />
            <MacroItem label="碳水" value={`${Math.round(totalCarbs)}g`} />
            <MacroItem label="脂肪" value={`${Math.round(totalFat)}g`} />
          </View>
        </View>

        <View style={styles.actionsWrap}>
          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.actionButton} onPress={openManualAdd}>
              <Ionicons name="add" size={22} color="#FFFFFF" />
              <Text style={styles.actionText}>手动添加</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.photoButton, analyzing && styles.actionDisabled]}
              onPress={() => pickAndAnalyzePhoto('camera')}
              disabled={analyzing}
            >
              {analyzing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="camera" size={22} color="#FFFFFF" />
              )}
              <Text style={styles.actionText}>拍照识别</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={[styles.libraryButton, analyzing && styles.actionDisabled]}
            onPress={() => pickAndAnalyzePhoto('library')}
            disabled={analyzing}
          >
            <Ionicons name="images" size={20} color="#FFFFFF" />
            <Text style={styles.actionText}>从相册识别</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>今天的饮食</Text>
        {meals.length > 0 ? (
          meals.map(meal => (
            <TouchableOpacity
              key={meal.id}
              style={styles.mealCard}
              onLongPress={() => handleDeleteMeal(meal.id)}
            >
              <View style={styles.mealHeader}>
                <View style={styles.mealInfo}>
                  <Text style={styles.mealType}>{formatMealType(meal.meal_type)}</Text>
                  <Text style={styles.mealTime}>{formatMealTime(meal.eaten_at)}</Text>
                </View>
                <Text style={styles.mealCalories}>
                  {meal.total_calories_kcal ? `${Math.round(meal.total_calories_kcal)} kcal` : '--'}
                </Text>
              </View>
              {!!meal.note && <Text style={styles.mealNote}>{meal.note}</Text>}
              <Text style={styles.mealMacros}>
                蛋白质 {Math.round(meal.protein_g || 0)}g · 碳水 {Math.round(meal.carbs_g || 0)}g ·
                脂肪 {Math.round(meal.fat_g || 0)}g
              </Text>
              <Text style={styles.deleteHint}>长按可删除</Text>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="restaurant-outline" size={48} color="#D1D5DB" />
            <Text style={styles.emptyText}>今天还没有饮食记录</Text>
            <Text style={styles.emptySubtext}>你可以手动添加，也可以直接拍照或从相册识别。</Text>
          </View>
        )}
      </View>

      <Modal visible={showAddModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                setShowAddModal(false);
                resetMealForm();
              }}
            >
              <Text style={styles.modalCancel}>取消</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>{photoUri ? '确认识别结果' : '添加饮食'}</Text>
            <TouchableOpacity onPress={handleAddMeal}>
              <Text style={styles.modalSave}>保存</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            {photoUri && (
              <View style={styles.photoPreview}>
                <Image source={{ uri: photoUri }} style={styles.photoImage} resizeMode="contain" />
                <Text style={styles.photoLabel}>AI 已识别出餐食信息，请确认后保存。</Text>
              </View>
            )}

            <Text style={styles.inputLabel}>餐次</Text>
            <View style={styles.mealTypeRow}>
              {MEAL_OPTIONS.map(option => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.mealTypeButton,
                    mealType === option.value && styles.mealTypeSelected,
                  ]}
                  onPress={() => setMealType(option.value)}
                >
                  <Text
                    style={[
                      styles.mealTypeText,
                      mealType === option.value && styles.mealTypeTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Input
              label="食物描述"
              value={mealName}
              onChangeText={setMealName}
              placeholder="例如：鸡胸肉沙拉配米饭"
            />
            <Text style={styles.inputLabel}>热量 (kcal)</Text>
            <NumericWheel
              value={mealCalories}
              onChange={setMealCalories}
              min={0}
              max={6000}
              step={50}
              suffix="kcal"
            />
            <Text style={styles.inputLabel}>蛋白质 (g)</Text>
            <NumericWheel
              value={mealProtein}
              onChange={setMealProtein}
              min={0}
              max={400}
              step={5}
              suffix="g"
            />
            <Text style={styles.inputLabel}>碳水 (g)</Text>
            <NumericWheel
              value={mealCarbs}
              onChange={setMealCarbs}
              min={0}
              max={400}
              step={5}
              suffix="g"
            />
            <Text style={styles.inputLabel}>脂肪 (g)</Text>
            <NumericWheel
              value={mealFat}
              onChange={setMealFat}
              min={0}
              max={200}
              step={5}
              suffix="g"
            />
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

function MacroItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.macroItem}>
      <Text style={styles.macroValue}>{value}</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

function Input({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'numeric';
}) {
  return (
    <>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={keyboardType}
        value={value}
        onChangeText={onChangeText}
      />
    </>
  );
}

function formatMealType(type: FoodEntry['meal_type']) {
  const labels: Record<FoodEntry['meal_type'], string> = {
    breakfast: '早餐',
    lunch: '午餐',
    dinner: '晚餐',
    snack: '加餐',
    unknown: '未分类',
  };
  return labels[type] || '未分类';
}

function formatMealTime(dateString: string) {
  return new Date(dateString).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: '#F59E0B',
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: { marginRight: 16 },
  title: { fontSize: 24, fontWeight: '700', color: '#FFFFFF' },
  content: { padding: 20 },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryLabel: { fontSize: 16, color: '#6B7280' },
  summaryValue: { fontSize: 24, fontWeight: '700', color: '#F59E0B' },
  progressBar: { height: 8, backgroundColor: '#FEF3C7', borderRadius: 4, marginBottom: 16 },
  progressFill: { height: '100%', backgroundColor: '#F59E0B', borderRadius: 4 },
  macroRow: { flexDirection: 'row', justifyContent: 'space-around' },
  macroItem: { alignItems: 'center' },
  macroValue: { fontSize: 18, fontWeight: '600', color: '#1F2937' },
  macroLabel: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  actionsWrap: { marginBottom: 24 },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  actionButton: {
    width: '48%',
    backgroundColor: '#F59E0B',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoButton: { backgroundColor: '#10B981' },
  libraryButton: {
    backgroundColor: '#2563EB',
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionDisabled: { opacity: 0.7 },
  actionText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', marginLeft: 8 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937', marginBottom: 16 },
  mealCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  mealHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealInfo: { flex: 1 },
  mealType: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  mealTime: { fontSize: 14, color: '#6B7280', marginTop: 2 },
  mealCalories: { fontSize: 18, fontWeight: '700', color: '#F59E0B' },
  mealNote: { fontSize: 14, color: '#374151', marginTop: 8 },
  mealMacros: { fontSize: 12, color: '#6B7280', marginTop: 6 },
  deleteHint: { fontSize: 11, color: '#D1D5DB', marginTop: 8, textAlign: 'right' },
  emptyCard: { backgroundColor: '#FFFFFF', padding: 40, borderRadius: 12, alignItems: 'center' },
  emptyText: { fontSize: 16, color: '#374151', marginTop: 12, fontWeight: '600' },
  emptySubtext: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 18,
  },
  modalContainer: { flex: 1, backgroundColor: '#F9FAFB' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalCancel: { fontSize: 16, color: '#6B7280' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  modalSave: { fontSize: 16, fontWeight: '700', color: '#3B82F6' },
  modalContent: { padding: 20 },
  photoPreview: { marginBottom: 20, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16 },
  photoImage: { width: '100%', height: 220, borderRadius: 12, backgroundColor: '#F3F4F6' },
  photoLabel: { marginTop: 10, fontSize: 13, color: '#6B7280', lineHeight: 20 },
  inputLabel: { fontSize: 14, color: '#6B7280', marginBottom: 8, marginTop: 12, fontWeight: '500' },
  mealTypeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 6 },
  mealTypeButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#E5E7EB',
  },
  mealTypeSelected: { backgroundColor: '#F59E0B' },
  mealTypeText: { color: '#4B5563', fontWeight: '600' },
  mealTypeTextSelected: { color: '#FFFFFF' },
  input: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 52,
    borderRadius: 12,
    fontSize: 16,
    lineHeight: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    color: '#111827',
    textAlignVertical: 'center',
  },
});
