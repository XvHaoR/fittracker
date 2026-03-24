import { useState, useRef, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert } from 'react-native';
import * as Location from 'expo-location';
import { getServices } from '../../database/services';
import { getToday, formatDuration, formatPace, formatDistance } from '../../shared/utils';
import { RunSession } from '../../shared/types/database';

export function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function useRunning() {
  const [runHistory, setRunHistory] = useState<RunSession[]>([]);
  const [weeklyStats, setWeeklyStats] = useState({ count: 0, totalDistance: 0 });
  const [gpsStatus, setGpsStatus] = useState<'checking' | 'ready' | 'denied'>('checking');

  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [distance, setDistance] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const locationSub = useRef<Location.LocationSubscription | null>(null);
  const pointIndex = useRef(0);
  const lastLocation = useRef<Location.LocationObject | null>(null);

  useFocusEffect(useCallback(() => {
    loadStats();
    checkGPS();
    return () => { stopTimer(); stopLocationTracking(); };
  }, []));

  const loadStats = async () => {
    try {
      const services = getServices();
      const profile = await services.userProfile.getFirst();
      if (!profile) return;
      const [history, stats] = await Promise.all([
        services.runSession.getHistory(profile.id, 5),
        services.getRunStatsThisWeek(profile.id),
      ]);
      setRunHistory(history);
      setWeeklyStats(stats);
    } catch {}
  };

  const checkGPS = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    setGpsStatus(status === 'granted' ? 'ready' : 'denied');
  };

  const startTimer = () => {
    timerRef.current = setInterval(() => setElapsedTime(prev => prev + 1), 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  };

  const startLocationTracking = async () => {
    locationSub.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5, timeInterval: 3000 },
      (loc) => {
        if (lastLocation.current && !isPaused) {
          const d = haversineDistance(
            lastLocation.current.coords.latitude, lastLocation.current.coords.longitude,
            loc.coords.latitude, loc.coords.longitude
          );
          if (d > 0.001 && d < 0.5) setDistance(prev => prev + d);
        }
        lastLocation.current = loc;
        if (sessionId && !isPaused) {
          const services = getServices();
          services.runSession.addRoutePoint({
            run_session_id: sessionId,
            point_index: pointIndex.current++,
            recorded_at: new Date().toISOString(),
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            altitude_m: loc.coords.altitude,
            accuracy_m: loc.coords.accuracy,
            speed_mps: loc.coords.speed,
            heading_deg: loc.coords.heading,
          });
        }
      }
    );
  };

  const stopLocationTracking = () => {
    if (locationSub.current) { locationSub.current.remove(); locationSub.current = null; }
  };

  const startRun = async () => {
    if (gpsStatus !== 'ready') {
      Alert.alert('GPS Required', 'Please enable location permissions to track your run.');
      return;
    }
    const services = getServices();
    const profile = await services.userProfile.getFirst();
    if (!profile) return;

    const session = await services.runSession.create({
      user_id: profile.id, linked_plan_day_id: null,
      started_at: new Date().toISOString(), ended_at: null, session_status: 'active',
      elapsed_time_sec: null, moving_time_sec: null, distance_km: null,
      avg_pace_sec_per_km: null, avg_speed_kmh: null, calories_kcal: null,
      step_count: null, route_point_count: null, gps_quality_note: null, note: null,
    });

    setSessionId(session.id);
    setIsRunning(true);
    setIsPaused(false);
    setElapsedTime(0);
    setDistance(0);
    pointIndex.current = 0;
    lastLocation.current = null;
    startTimer();
    await startLocationTracking();
  };

  const pauseRun = () => {
    setIsPaused(!isPaused);
    if (!isPaused) stopTimer(); else startTimer();
  };

  const finishRun = async () => {
    stopTimer();
    stopLocationTracking();
    setIsRunning(false);
    if (!sessionId) return;

    const services = getServices();
    const pace = distance > 0 ? (elapsedTime / 60) / distance : null;

    await services.runSession.finish(sessionId, {
      elapsed_time_sec: elapsedTime,
      moving_time_sec: elapsedTime,
      distance_km: Math.round(distance * 1000) / 1000,
      avg_pace_sec_per_km: pace ? Math.round(pace * 60) : null,
      avg_speed_kmh: pace ? Math.round((60 / pace) * 100) / 100 : null,
      calories_kcal: distance > 0 ? Math.round(distance * 60) : null,
      route_point_count: pointIndex.current,
    });

    setSessionId(null);
    loadStats();

    Alert.alert('Run Complete!', `Distance: ${formatDistance(distance)}\nTime: ${formatDuration(elapsedTime)}\nPace: ${pace ? formatPace(pace) + '/km' : '--:--'}`, [{ text: 'OK' }]);
  };

  const discardRun = async () => {
    stopTimer();
    stopLocationTracking();
    setIsRunning(false);
    if (sessionId) {
      const services = getServices();
      await services.runSession.update(sessionId, { session_status: 'discarded' });
      setSessionId(null);
    }
  };

  return {
    runHistory, weeklyStats, gpsStatus,
    isRunning, isPaused, elapsedTime, distance,
    startRun, pauseRun, finishRun, discardRun, reload: loadStats,
  };
}
