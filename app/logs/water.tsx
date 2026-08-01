import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useState, useCallback } from 'react';
import { getServices } from '../../src/database/services';
import { getToday, formatDisplayTime } from '../../src/shared/utils';
import { WaterEntry } from '../../src/shared/types/database';
import { DEFAULT_WATER_GOAL_ML } from '../../src/shared/constants';
import { resolveNutritionTargets } from '../../src/shared/utils/goals';
import { Stepper } from '../../src/shared/components/InputControls';
import {
  Header,
  Card,
  SectionTitle,
  ProgressBar,
  EmptyState,
  Button,
} from '../../src/shared/components';

export default function WaterScreen() {
  const [waterAmount, setWaterAmount] = useState(250);
  const [totalToday, setTotalToday] = useState(0);
  const [history, setHistory] = useState<WaterEntry[]>([]);
  const [, setLoading] = useState(true);
  const [waterGoal, setWaterGoal] = useState(DEFAULT_WATER_GOAL_ML);
  const quickAddAmounts = [100, 250, 500, 750];

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) {
        setLoading(false);
        return;
      }
      const today = getToday();
      const [total, entries, goalProfile] = await Promise.all([
        services.waterEntry.getTotalByDate(profile.id, today),
        services.waterEntry.getByDate(profile.id, today),
        services.goalProfile.getActive(profile.id),
      ]);
      setTotalToday(total);
      setHistory(entries);
      setWaterGoal(resolveNutritionTargets(goalProfile).waterGoal);
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const handleAddWater = async () => {
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) return;
      await services.waterEntry.create({
        user_id: profile.id,
        logged_at: new Date().toISOString(),
        amount_ml: waterAmount,
        source_type: 'user',
        note: null,
      });
      loadData();
    } catch (e: any) {
      Alert.alert('错误', e.message);
    }
  };

  const handleDelete = async (id: string) => {
    Alert.alert('删除记录', '确定要删除这条饮水记录吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          const services = getServices();
          await services.waterEntry.delete(id);
          loadData();
        },
      },
    ]);
  };

  const progress = Math.min((totalToday / waterGoal) * 100, 100);

  return (
    <ScrollView style={styles.container}>
      <Header title="饮水记录" showBack />
      <View style={styles.content}>
        <Card style={styles.progressCard}>
          <Ionicons name="water" size={40} color="#3B82F6" />
          <Text style={styles.amountText}>{Math.round(totalToday)}</Text>
          <Text style={styles.unitText}>毫升</Text>
          <Text style={styles.goalText}>目标：{waterGoal} ml</Text>
          <ProgressBar progress={progress} color="#3B82F6" />
          <Text style={styles.remainingText}>还差 {Math.max(0, waterGoal - totalToday)} ml</Text>
        </Card>
        <SectionTitle>快速添加</SectionTitle>
        <View style={styles.quickAddRow}>
          {quickAddAmounts.map(amount => (
            <TouchableOpacity
              key={amount}
              style={[styles.quickAddButton, waterAmount === amount && styles.quickAddSelected]}
              onPress={() => setWaterAmount(amount)}
            >
              <Ionicons
                name="water"
                size={24}
                color={waterAmount === amount ? '#FFFFFF' : '#3B82F6'}
              />
              <Text
                style={[styles.quickAddText, waterAmount === amount && styles.quickAddTextSelected]}
              >
                {amount}ml
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ marginBottom: 16 }}>
          <Stepper
            value={waterAmount}
            onChange={setWaterAmount}
            step={50}
            min={50}
            max={2000}
            suffix="ml"
          />
        </View>
        <Button
          title={`添加 ${waterAmount} ml`}
          icon="add"
          onPress={handleAddWater}
          style={{ marginBottom: 24 }}
        />
        <SectionTitle>今日记录</SectionTitle>
        {history.length > 0 ? (
          history.map(entry => (
            <View key={entry.id} style={styles.historyCard}>
              <View style={styles.historyIcon}>
                <Ionicons name="water" size={20} color="#3B82F6" />
              </View>
              <View style={styles.historyInfo}>
                <Text style={styles.historyTime}>{formatDisplayTime(entry.logged_at)}</Text>
                <Text style={styles.historyAmount}>{entry.amount_ml} ml</Text>
              </View>
              <TouchableOpacity onPress={() => handleDelete(entry.id)}>
                <Ionicons name="trash-outline" size={20} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))
        ) : (
          <EmptyState icon="water-outline" message="今天还没有饮水记录" />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  content: { padding: 20 },
  progressCard: { alignItems: 'center', marginBottom: 24 },
  amountText: { fontSize: 32, fontWeight: 'bold', color: '#1F2937', marginTop: 8 },
  unitText: { fontSize: 16, color: '#6B7280' },
  goalText: { fontSize: 16, color: '#6B7280', marginBottom: 12, marginTop: 8 },
  remainingText: { fontSize: 14, color: '#9CA3AF', marginTop: 8 },
  quickAddRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  quickAddButton: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    width: '23%',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  quickAddSelected: { backgroundColor: '#3B82F6', borderColor: '#3B82F6' },
  quickAddText: { fontSize: 14, color: '#374151', marginTop: 8 },
  quickAddTextSelected: { color: '#FFFFFF', fontWeight: '600' },
  historyCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  historyIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EBF5FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  historyInfo: { flex: 1 },
  historyTime: { fontSize: 14, color: '#6B7280' },
  historyAmount: { fontSize: 16, fontWeight: '600', color: '#1F2937', marginTop: 2 },
});
