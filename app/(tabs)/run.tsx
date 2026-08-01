import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { getServices } from '../../src/database/services';
import { formatDistance, formatDuration, formatPace } from '../../src/shared/utils';
import { RunSession } from '../../src/shared/types/database';
import { BAIDU_MAP_API_KEY_SETTING } from '../../src/features/running/baiduMap';

export default function RunScreen() {
  const router = useRouter();
  const [runHistory, setRunHistory] = useState<RunSession[]>([]);
  const [weeklyStats, setWeeklyStats] = useState({ count: 0, totalDistance: 0 });
  const [gpsStatus, setGpsStatus] = useState<'checking' | 'ready' | 'denied'>('checking');
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [distance, setDistance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [baiduMapApiKey, setBaiduMapApiKey] = useState<string | null>(null);

  const refreshTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const pointIndexRef = useRef(0);
  const lastLocationRef = useRef<Location.LocationObject | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const isPausedRef = useRef(false);
  const isRunningRef = useRef(false);
  const sessionStartMsRef = useRef<number | null>(null);
  const pausedDurationMsRef = useRef(0);
  const pauseStartedMsRef = useRef<number | null>(null);

  const computeElapsedSeconds = useCallback(() => {
    if (!sessionStartMsRef.current) {
      return 0;
    }

    const now = Date.now();
    const pausedMs =
      pausedDurationMsRef.current +
      (pauseStartedMsRef.current ? now - pauseStartedMsRef.current : 0);
    return Math.max(0, Math.floor((now - sessionStartMsRef.current - pausedMs) / 1000));
  }, []);

  const syncElapsedTime = useCallback(() => {
    setElapsedTime(computeElapsedSeconds());
  }, [computeElapsedSeconds]);

  useFocusEffect(
    useCallback(() => {
      loadContext();
      checkGPS();
    }, [])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active' && isRunningRef.current) {
        syncElapsedTime();
      }
    });

    return () => {
      sub.remove();
      stopRefreshTimer();
      stopLocationTracking();
    };
  }, [syncElapsedTime]);

  async function loadContext() {
    setLoading(true);
    try {
      const services = getServices();
      const profile = await services.userProfile.ensurePrimaryProfile();
      try {
        await services.runSession.interruptStaleActiveRuns(profile.id);
      } catch {
        // Stale-session recovery must never break the run tab.
      }
      const [history, stats, mapKey] = await Promise.all([
        services.runSession.getHistory(profile.id, 5),
        services.getRunStatsThisWeek(profile.id),
        services.appSetting.get(BAIDU_MAP_API_KEY_SETTING),
      ]);
      setRunHistory(history);
      setWeeklyStats(stats);
      setBaiduMapApiKey(mapKey);
    } finally {
      setLoading(false);
    }
  }

  async function checkGPS() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    setGpsStatus(status === 'granted' ? 'ready' : 'denied');
  }

  function stopRefreshTimer() {
    if (refreshTimerRef.current) {
      clearInterval(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }

  function startRefreshTimer() {
    stopRefreshTimer();
    refreshTimerRef.current = setInterval(() => {
      syncElapsedTime();
    }, 1000);
  }

  async function startLocationTracking(activeSessionId: string) {
    locationSubRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        distanceInterval: 5,
        timeInterval: 3000,
      },
      async loc => {
        if (isPausedRef.current) {
          lastLocationRef.current = loc;
          return;
        }

        if (lastLocationRef.current) {
          const nextDistance = haversineDistance(
            lastLocationRef.current.coords.latitude,
            lastLocationRef.current.coords.longitude,
            loc.coords.latitude,
            loc.coords.longitude
          );

          if (nextDistance > 0.001 && nextDistance < 0.5) {
            setDistance(current => current + nextDistance);
          }
        }

        lastLocationRef.current = loc;
        syncElapsedTime();

        try {
          const services = getServices();
          await services.runSession.addRoutePoint({
            run_session_id: activeSessionId,
            point_index: pointIndexRef.current++,
            recorded_at: new Date().toISOString(),
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            altitude_m: loc.coords.altitude,
            accuracy_m: loc.coords.accuracy,
            speed_mps: loc.coords.speed,
            heading_deg: loc.coords.heading,
          });
        } catch {
          // Ignore transient route point failures while the run continues.
        }
      }
    );
  }

  function stopLocationTracking() {
    if (locationSubRef.current) {
      locationSubRef.current.remove();
      locationSubRef.current = null;
    }
  }

  async function handleStartRun() {
    if (gpsStatus !== 'ready') {
      Alert.alert('需要 GPS', '请先开启定位权限，再开始跑步。');
      return;
    }

    const services = getServices();
    const profile = await services.userProfile.ensurePrimaryProfile();
    const startedAt = new Date().toISOString();

    const session = await services.runSession.create({
      user_id: profile.id,
      linked_plan_day_id: null,
      started_at: startedAt,
      ended_at: null,
      session_status: 'active',
      elapsed_time_sec: null,
      moving_time_sec: null,
      distance_km: null,
      avg_pace_sec_per_km: null,
      avg_speed_kmh: null,
      calories_kcal: null,
      step_count: null,
      route_point_count: null,
      gps_quality_note: null,
      note: null,
    });

    sessionStartMsRef.current = Date.now();
    pausedDurationMsRef.current = 0;
    pauseStartedMsRef.current = null;
    pointIndexRef.current = 0;
    lastLocationRef.current = null;
    sessionIdRef.current = session.id;
    isPausedRef.current = false;
    isRunningRef.current = true;

    setIsRunning(true);
    setIsPaused(false);
    setElapsedTime(0);
    setDistance(0);

    startRefreshTimer();
    await startLocationTracking(session.id);
  }

  function handlePauseToggle() {
    if (!isRunningRef.current) {
      return;
    }

    if (isPausedRef.current) {
      pausedDurationMsRef.current += Date.now() - (pauseStartedMsRef.current || Date.now());
      pauseStartedMsRef.current = null;
      isPausedRef.current = false;
      setIsPaused(false);
      syncElapsedTime();
      startRefreshTimer();
    } else {
      pauseStartedMsRef.current = Date.now();
      isPausedRef.current = true;
      setIsPaused(true);
      syncElapsedTime();
      stopRefreshTimer();
    }
  }

  async function handleFinishRun() {
    if (!sessionIdRef.current) {
      return;
    }

    syncElapsedTime();
    const finalElapsed = computeElapsedSeconds();
    const finalDistance = distance;
    const paceMinPerKm = finalDistance > 0 ? finalElapsed / 60 / finalDistance : 0;

    stopRefreshTimer();
    stopLocationTracking();
    isRunningRef.current = false;
    isPausedRef.current = false;

    const services = getServices();
    await services.runSession.finish(sessionIdRef.current, {
      elapsed_time_sec: finalElapsed,
      moving_time_sec: finalElapsed,
      distance_km: Math.round(finalDistance * 1000) / 1000,
      avg_pace_sec_per_km: finalDistance > 0 ? Math.round(finalElapsed / finalDistance) : null,
      avg_speed_kmh: paceMinPerKm > 0 ? Math.round((60 / paceMinPerKm) * 100) / 100 : null,
      calories_kcal: finalDistance > 0 ? Math.round(finalDistance * 60) : null,
      route_point_count: pointIndexRef.current,
    });

    sessionIdRef.current = null;
    setIsRunning(false);
    setIsPaused(false);
    await loadContext();

    Alert.alert(
      '跑步完成',
      `距离：${formatDistance(finalDistance)}\n时间：${formatDuration(finalElapsed)}\n配速：${paceMinPerKm > 0 ? `${formatPace(paceMinPerKm)}/km` : '--:--'}`
    );
  }

  async function handleDiscardRun() {
    stopRefreshTimer();
    stopLocationTracking();
    isRunningRef.current = false;
    isPausedRef.current = false;

    if (sessionIdRef.current) {
      const services = getServices();
      await services.runSession.update(sessionIdRef.current, { session_status: 'discarded' });
    }

    sessionIdRef.current = null;
    setIsRunning(false);
    setIsPaused(false);
    setElapsedTime(0);
    setDistance(0);
    await loadContext();
  }

  const paceMinPerKm = distance > 0 ? elapsedTime / 60 / distance : 0;
  const lastRun = runHistory[0];

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  if (isRunning) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>跑步中</Text>
          <Text style={styles.subtitle}>计时会根据真实时间补算，锁屏后回到页面也不会少记。</Text>
        </View>

        <View style={styles.content}>
          <View style={styles.heroCard}>
            <View style={styles.metricGrid}>
              <MetricCard value={formatDuration(elapsedTime)} label="时间" />
              <MetricCard value={distance.toFixed(2)} label="公里" />
              <MetricCard
                value={paceMinPerKm > 0 ? formatPace(paceMinPerKm) : '--:--'}
                label="配速"
              />
            </View>
            <View style={styles.statusRow}>
              <StatusPill
                icon="location"
                color={gpsStatus === 'ready' ? '#10B981' : '#EF4444'}
                label={gpsStatus === 'ready' ? 'GPS 已连接' : 'GPS 未就绪'}
              />
              <StatusPill
                icon={isPaused ? 'pause-circle' : 'play-circle'}
                color={isPaused ? '#F59E0B' : '#2563EB'}
                label={isPaused ? '已暂停' : '记录中'}
              />
            </View>
          </View>

          <View style={styles.mapCard}>
            <Ionicons name="map-outline" size={26} color="#2563EB" />
            <View style={styles.mapInfo}>
              <Text style={styles.mapTitle}>百度地图轨迹接口</Text>
              <Text style={styles.mapText}>
                {baiduMapApiKey
                  ? '已配置 API Key，后续可以把轨迹叠加到百度地图组件。'
                  : '还未配置 API Key，先到设置页补充百度地图接口。'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.inlineAction}
              onPress={() => router.push('/settings/maps')}
            >
              <Text style={styles.inlineActionText}>{baiduMapApiKey ? '查看' : '设置'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.controlRow}>
            <TouchableOpacity style={styles.pauseButton} onPress={handlePauseToggle}>
              <Ionicons name={isPaused ? 'play' : 'pause'} size={26} color="#FFFFFF" />
              <Text style={styles.controlText}>{isPaused ? '继续' : '暂停'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.finishButton} onPress={handleFinishRun}>
              <Ionicons name="stop" size={26} color="#FFFFFF" />
              <Text style={styles.controlText}>结束</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.discardButton} onPress={handleDiscardRun}>
            <Text style={styles.discardText}>放弃本次跑步</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>跑步</Text>
        <Text style={styles.subtitle}>
          和首页、计划页统一的配色与卡片风格，跑步入口保持一致体验。
        </Text>
      </View>

      <View style={styles.content}>
        <View style={styles.metricGrid}>
          <MetricCard value={String(weeklyStats.count)} label="本周跑步" />
          <MetricCard value={`${weeklyStats.totalDistance.toFixed(1)} km`} label="本周距离" />
          <MetricCard
            value={lastRun ? formatDuration(lastRun.elapsed_time_sec || 0) : '--:--'}
            label="上次用时"
          />
        </View>

        <TouchableOpacity style={styles.startButton} onPress={handleStartRun}>
          <Ionicons name="play" size={28} color="#FFFFFF" />
          <Text style={styles.startButtonText}>开始跑步</Text>
        </TouchableOpacity>

        <View style={styles.mapCard}>
          <Ionicons name="layers-outline" size={26} color="#2563EB" />
          <View style={styles.mapInfo}>
            <Text style={styles.mapTitle}>百度地图轨迹接口</Text>
            <Text style={styles.mapText}>
              {baiduMapApiKey
                ? '已配置百度地图 API Key，轨迹叠加接口已经预留。'
                : '未配置百度地图 API Key，先到设置页补充接口信息。'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.inlineAction}
            onPress={() => router.push('/settings/maps')}
          >
            <Text style={styles.inlineActionText}>{baiduMapApiKey ? '查看' : '设置'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.lastRunSection}>
          <Text style={styles.sectionTitle}>上次跑步</Text>
          <View style={styles.lastRunCard}>
            {lastRun ? (
              <>
                <Text style={styles.lastRunDate}>
                  {new Date(lastRun.started_at).toLocaleDateString('zh-CN', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                  })}
                </Text>
                <View style={styles.lastRunStats}>
                  <Text style={styles.lastRunStat}>{formatDistance(lastRun.distance_km || 0)}</Text>
                  <Text style={styles.lastRunStat}>
                    {formatDuration(lastRun.elapsed_time_sec || 0)}
                  </Text>
                  <Text style={styles.lastRunStat}>
                    {lastRun.avg_pace_sec_per_km
                      ? `${formatPace(lastRun.avg_pace_sec_per_km / 60)}/km`
                      : '--:--'}
                  </Text>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.lastRunDate}>暂无跑步记录</Text>
                <Text style={styles.lastRunInfo}>开始你的第一次跑步吧。</Text>
              </>
            )}
          </View>
        </View>

        <View
          style={[styles.gpsCard, gpsStatus === 'denied' ? styles.gpsCardError : styles.gpsCardOk]}
        >
          <Ionicons
            name="location"
            size={18}
            color={gpsStatus === 'denied' ? '#DC2626' : '#16A34A'}
          />
          <Text style={[styles.gpsText, gpsStatus === 'denied' && styles.gpsTextError]}>
            {gpsStatus === 'checking'
              ? '正在检查 GPS 权限...'
              : gpsStatus === 'ready'
                ? 'GPS 已就绪'
                : 'GPS 权限未开启'}
          </Text>
        </View>
      </View>
    </View>
  );
}

function MetricCard({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function StatusPill({
  icon,
  color,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
}) {
  return (
    <View style={styles.statusPill}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={styles.statusPillText}>{label}</Text>
    </View>
  );
}

function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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
    flex: 1,
    padding: 20,
  },
  metricGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  metricCard: {
    width: '31%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2563EB',
  },
  metricLabel: {
    marginTop: 6,
    fontSize: 12,
    color: '#64748B',
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
    marginBottom: 18,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 14,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusPillText: {
    marginLeft: 6,
    fontSize: 12,
    color: '#475569',
  },
  startButton: {
    backgroundColor: '#2563EB',
    borderRadius: 18,
    paddingVertical: 18,
    marginBottom: 18,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  startButtonText: {
    marginLeft: 10,
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  mapCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  mapInfo: {
    flex: 1,
    marginLeft: 12,
  },
  mapTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  mapText: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
    color: '#64748B',
  },
  inlineAction: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#DBEAFE',
  },
  inlineActionText: {
    color: '#2563EB',
    fontSize: 12,
    fontWeight: '700',
  },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
  },
  pauseButton: {
    flex: 1,
    backgroundColor: '#F59E0B',
    borderRadius: 18,
    paddingVertical: 18,
    alignItems: 'center',
  },
  finishButton: {
    flex: 1,
    backgroundColor: '#EF4444',
    borderRadius: 18,
    paddingVertical: 18,
    alignItems: 'center',
  },
  controlText: {
    marginTop: 6,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  discardButton: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  discardText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '600',
  },
  lastRunSection: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  lastRunCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  lastRunDate: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
  },
  lastRunInfo: {
    marginTop: 6,
    fontSize: 14,
    color: '#64748B',
  },
  lastRunStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  lastRunStat: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2563EB',
  },
  gpsCard: {
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  gpsCardOk: {
    backgroundColor: '#ECFDF5',
  },
  gpsCardError: {
    backgroundColor: '#FEE2E2',
  },
  gpsText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#166534',
    fontWeight: '600',
  },
  gpsTextError: {
    color: '#DC2626',
  },
});
