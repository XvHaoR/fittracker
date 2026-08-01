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
import { getToday } from '../../src/shared/utils';
import {
  DEFAULT_CALORIE_GOAL,
  DEFAULT_PROTEIN_GOAL_G,
  DEFAULT_WATER_GOAL_ML,
} from '../../src/shared/constants';
import { NutritionTargets, resolveNutritionTargets } from '../../src/shared/utils/goals';

const DEFAULT_NUTRITION: NutritionTargets = {
  calorieGoal: DEFAULT_CALORIE_GOAL,
  waterGoal: DEFAULT_WATER_GOAL_ML,
  proteinGoal: DEFAULT_PROTEIN_GOAL_G,
};

export default function LogsScreen() {
  const router = useRouter();
  const [calories, setCalories] = useState(0);
  const [water, setWater] = useState(0);
  const [protein, setProtein] = useState(0);
  const [mealCount, setMealCount] = useState(0);
  const [waterCount, setWaterCount] = useState(0);
  const [workoutCount, setWorkoutCount] = useState(0);
  const [nutrition, setNutrition] = useState<NutritionTargets>(DEFAULT_NUTRITION);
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
      const profile = await services.userProfile.ensurePrimaryProfile();
      const today = getToday();

      const [calorieTotal, waterTotal, meals, waterEntries, completions, goalProfile] =
        await Promise.all([
          services.foodEntry.getTotalCaloriesByDate(profile.id, today),
          services.waterEntry.getTotalByDate(profile.id, today),
          services.foodEntry.getByDate(profile.id, today),
          services.waterEntry.getByDate(profile.id, today),
          services.getWorkoutCompletionCount(profile.id, today),
          services.goalProfile.getActive(profile.id),
        ]);

      setCalories(calorieTotal);
      setWater(waterTotal);
      setMealCount(meals.length);
      setWaterCount(waterEntries.length);
      setWorkoutCount(completions);
      setProtein(meals.reduce((sum: number, meal: any) => sum + (meal.protein_g || 0), 0));
      setNutrition(resolveNutritionTargets(goalProfile));
    } finally {
      setLoading(false);
    }
  }

  const categories = [
    {
      name: '饮食',
      icon: 'restaurant-outline',
      count: mealCount,
      color: '#F59E0B',
      route: '/logs/meals',
    },
    {
      name: '饮水',
      icon: 'water-outline',
      count: waterCount,
      color: '#2563EB',
      route: '/logs/water',
    },
    { name: '体重', icon: 'scale-outline', count: 0, color: '#8B5CF6', route: '/profile' },
    {
      name: '训练',
      icon: 'fitness-outline',
      count: workoutCount,
      color: '#10B981',
      route: '/(tabs)/plan',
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
        <Text style={styles.title}>记录</Text>
        <Text style={styles.subtitle}>把饮食、饮水、体重和训练完成情况集中在一个入口里。</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.sectionTitle}>今日汇总</Text>
        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>热量</Text>
            <Text style={styles.summaryValue}>
              {Math.round(calories)} / {nutrition.calorieGoal} kcal
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>饮水</Text>
            <Text style={styles.summaryValue}>
              {Math.round(water)} / {nutrition.waterGoal} ml
            </Text>
          </View>
          <View style={styles.summaryRowLast}>
            <Text style={styles.summaryLabel}>蛋白质</Text>
            <Text style={styles.summaryValue}>
              {Math.round(protein)} / {nutrition.proteinGoal} g
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>分类入口</Text>
        {categories.map(category => (
          <TouchableOpacity
            key={category.name}
            style={styles.categoryCard}
            onPress={() => router.push(category.route as any)}
          >
            <View style={[styles.categoryIcon, { backgroundColor: `${category.color}20` }]}>
              <Ionicons name={category.icon as any} size={22} color={category.color} />
            </View>
            <View style={styles.categoryInfo}>
              <Text style={styles.categoryName}>{category.name}</Text>
              <Text style={styles.categoryCount}>今天 {category.count} 条记录</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    backgroundColor: '#0F172A',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: '#CBD5E1',
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 24,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  summaryRowLast: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 10,
  },
  summaryLabel: {
    fontSize: 15,
    color: '#64748B',
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  categoryCard: {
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
  categoryIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryInfo: {
    flex: 1,
    marginLeft: 14,
  },
  categoryName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
  categoryCount: {
    marginTop: 4,
    fontSize: 13,
    color: '#64748B',
  },
});
