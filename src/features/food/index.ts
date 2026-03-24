import { useState, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert } from 'react-native';
import { getServices } from '../../database/services';
import { getToday, formatDisplayTime } from '../../shared/utils';
import { FoodEntry } from '../../shared/types/database';

export function useFoodTracking() {
  const [meals, setMeals] = useState<FoodEntry[]>([]);
  const [totalCalories, setTotalCalories] = useState(0);
  const [totalProtein, setTotalProtein] = useState(0);
  const [totalCarbs, setTotalCarbs] = useState(0);
  const [totalFat, setTotalFat] = useState(0);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) { setLoading(false); return; }
      const today = getToday();
      const [mealsData, cal] = await Promise.all([
        services.foodEntry.getByDate(profile.id, today),
        services.foodEntry.getTotalCaloriesByDate(profile.id, today),
      ]);
      setMeals(mealsData);
      setTotalCalories(cal);
      setTotalProtein(mealsData.reduce((s: number, m: any) => s + (m.protein_g || 0), 0));
      setTotalCarbs(mealsData.reduce((s: number, m: any) => s + (m.carbs_g || 0), 0));
      setTotalFat(mealsData.reduce((s: number, m: any) => s + (m.fat_g || 0), 0));
    } catch {} finally {
      setLoading(false);
    }
  };

  const addMeal = async (meal: {
    type: string;
    name?: string;
    calories?: number;
    protein?: number;
    carbs?: number;
    fat?: number;
  }) => {
    if (!meal.name && !meal.calories) {
      Alert.alert('Error', 'Please enter at least a meal name or calories.');
      return false;
    }
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) return false;
      await services.foodEntry.create({
        user_id: profile.id,
        eaten_at: new Date().toISOString(),
        meal_type: meal.type as any,
        total_calories_kcal: meal.calories || null,
        protein_g: meal.protein || null,
        carbs_g: meal.carbs || null,
        fat_g: meal.fat || null,
        source_type: 'manual',
        note: meal.name || null,
        photo_uri: null,
      });
      loadData();
      return true;
    } catch (e: any) {
      Alert.alert('Error', e.message);
      return false;
    }
  };

  const deleteMeal = async (id: string) => {
    Alert.alert('Delete Meal', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        const services = getServices();
        await services.foodEntry.delete(id);
        loadData();
      }},
    ]);
  };

  return { meals, totalCalories, totalProtein, totalCarbs, totalFat, loading, addMeal, deleteMeal, reload: loadData };
}
