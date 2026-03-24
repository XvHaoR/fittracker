import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

export default function ActiveRunScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Ionicons name="walk" size={64} color="#9CA3AF" />
        <Text style={styles.title}>跑步追踪</Text>
        <Text style={styles.subtitle}>GPS 追踪和跑步管理功能已集成在跑步标签页中。请使用跑步页面的"开始跑步"按钮。</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/(tabs)/run')}>
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          <Text style={styles.backText}>前往跑步页面</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1F2937', justifyContent: 'center', alignItems: 'center' },
  content: { padding: 40, alignItems: 'center' },
  title: { fontSize: 22, fontWeight: 'bold', color: '#FFFFFF', marginTop: 16 },
  subtitle: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 12, lineHeight: 22 },
  backButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#3B82F6', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12, marginTop: 32 },
  backText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600', marginLeft: 8 },
});
