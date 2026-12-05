import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { EXERCISES } from '../data/exercises';
import {
  getAllBodyMetrics,
  getAllExercises,
  getAllWorkoutLogs,
  getAllWorkoutPlans,
  getDB,
} from '../db/indexedDb';
import type {
  BodyMetricRecord,
  Exercise,
  UserProfile,
  WorkoutLog,
  WorkoutPlan,
} from '../types/fitness';
import {
  getActivePlanId,
  getSavedUserProfile,
  saveActivePlanId,
  saveUserProfile,
} from '../utils/userProfile';
import { isSupabaseConfigured, supabase } from './supabase';

export const LOCAL_DATA_CHANGED_EVENT = 'ironflow:local-data-changed';
export const CLOUD_SYNCED_EVENT = 'ironflow:cloud-synced';
const LAST_SYNCED_STORAGE_KEY = 'ironflow-last-synced-at';

interface CloudFitnessRow {
  user_id: string;
  user_profile: UserProfile | null;
  active_plan_id: string | null;
  workout_plans: WorkoutPlan[] | null;
  workout_logs: WorkoutLog[] | null;
  body_metrics: BodyMetricRecord[] | null;
  custom_exercises: Exercise[] | null;
  updated_at?: string;
}

export interface CloudSyncSnapshot {
  userProfile: UserProfile | null;
  activePlanId: string | null;
  workoutPlans: WorkoutPlan[];
  workoutLogs: WorkoutLog[];
  bodyMetrics: BodyMetricRecord[];
  customExercises: Exercise[];
}

const BUILTIN_EXERCISE_IDS = new Set(EXERCISES.map((ex) => ex.id));

let isApplyingRemotePull = false;
let pushDebounceTimer: number | null = null;

export function notifyLocalDataChanged(): void {
  if (isApplyingRemotePull || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(LOCAL_DATA_CHANGED_EVENT));
}

function saveLastSyncedAt(ts: number): void {
  try {
    localStorage.setItem(LAST_SYNCED_STORAGE_KEY, String(ts));
  } catch {
    // Ignore storage errors
  }
}

export function getLastSyncedAt(): number | null {
  try {
    const raw = localStorage.getItem(LAST_SYNCED_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

async function readLocalSnapshot(): Promise<CloudSyncSnapshot> {
  const [plans, logs, metrics, allExercises] = await Promise.all([
    getAllWorkoutPlans().catch(() => [] as WorkoutPlan[]),
    getAllWorkoutLogs().catch(() => [] as WorkoutLog[]),
    getAllBodyMetrics().catch(() => [] as BodyMetricRecord[]),
    getAllExercises().catch(() => [] as Exercise[]),
  ]);

  const customExercises = allExercises.filter(
    (ex) => !BUILTIN_EXERCISE_IDS.has(ex.id),
  );

  return {
    userProfile: getSavedUserProfile(),
    activePlanId: getActivePlanId(),
    workoutPlans: plans,
    workoutLogs: logs,
    bodyMetrics: metrics,
    customExercises,
  };
}

function mergeByKey<T>(
  localItems: T[],
  remoteItems: T[],
  getKey: (item: T) => string,
  getTimestamp: (item: T) => number,
): T[] {
  const map = new Map<string, T>();
  for (const item of remoteItems) {
    map.set(getKey(item), item);
  }
  for (const item of localItems) {
    const key = getKey(item);
    const existing = map.get(key);
    if (!existing || getTimestamp(item) >= getTimestamp(existing)) {
      map.set(key, item);
    }
  }
  return Array.from(map.values());
}

function mergeProfiles(
  local: UserProfile | null,
  remote: UserProfile | null,
): UserProfile | null {
  if (!local) return remote;
  if (!remote) return local;
  // Prefer completed profile over skipped placeholder
  if (local.skipped && !remote.skipped) return remote;
  if (!local.skipped && remote.skipped) return local;
  return (local.updatedAt ?? 0) >= (remote.updatedAt ?? 0) ? local : remote;
}

async function writeMergedToLocal(snapshot: CloudSyncSnapshot): Promise<void> {
  isApplyingRemotePull = true;
  try {
    if (snapshot.userProfile) {
      saveUserProfile(snapshot.userProfile);
    }
    if (snapshot.activePlanId) {
      saveActivePlanId(snapshot.activePlanId);
    }

    const db = await getDB();

    if (snapshot.workoutPlans.length > 0) {
      const tx = db.transaction('workoutPlans', 'readwrite');
      await Promise.all([
        ...snapshot.workoutPlans.map((p) => tx.store.put(p)),
        tx.done,
      ]);
    }

    if (snapshot.workoutLogs.length > 0) {
      const tx = db.transaction('workoutLogs', 'readwrite');
      await Promise.all([
        ...snapshot.workoutLogs.map((l) => tx.store.put(l)),
        tx.done,
      ]);
    }

    if (snapshot.bodyMetrics.length > 0) {
      const tx = db.transaction('body_metrics', 'readwrite');
      await Promise.all([
        ...snapshot.bodyMetrics.map((m) => tx.store.put(m)),
        tx.done,
      ]);
    }

    if (snapshot.customExercises.length > 0) {
      const tx = db.transaction('exercises', 'readwrite');
      await Promise.all([
        ...snapshot.customExercises.map((ex) => tx.store.put(ex)),
        tx.done,
      ]);
    }
  } finally {
    isApplyingRemotePull = false;
  }
}

/**
 * 雙向合併本機與雲端資料（首次登入、換裝置或手動點擊「立即同步」時執行）。
 */
export async function syncAllDataWithCloud(userId: string): Promise<number> {
  if (!supabase) {
    throw new Error('尚未設定 Supabase 環境變數');
  }

  const local = await readLocalSnapshot();

  const { data, error } = await supabase
    .from('user_fitness_data')
    .select(
      'user_id, user_profile, active_plan_id, workout_plans, workout_logs, body_metrics, custom_exercises, updated_at',
    )
    .eq('user_id', userId)
    .maybeSingle<CloudFitnessRow>();

  if (error) {
    throw new Error(error.message);
  }

  const merged: CloudSyncSnapshot = {
    userProfile: mergeProfiles(local.userProfile, data?.user_profile ?? null),
    activePlanId: local.activePlanId ?? data?.active_plan_id ?? null,
    workoutPlans: mergeByKey(
      local.workoutPlans,
      Array.isArray(data?.workout_plans) ? data.workout_plans : [],
      (p) => p.id,
      (p) => p.updatedAt ?? p.createdAt ?? 0,
    ),
    workoutLogs: mergeByKey(
      local.workoutLogs,
      Array.isArray(data?.workout_logs) ? data.workout_logs : [],
      (l) => l.id,
      (l) => l.createdAt ?? 0,
    ),
    bodyMetrics: mergeByKey(
      local.bodyMetrics,
      Array.isArray(data?.body_metrics) ? data.body_metrics : [],
      (m) => m.date,
      (m) => m.updatedAt ?? 0,
    ),
    customExercises: mergeByKey(
      local.customExercises,
      Array.isArray(data?.custom_exercises) ? data.custom_exercises : [],
      (ex) => ex.id,
      () => 1,
    ),
  };

  await writeMergedToLocal(merged);

  const { error: upsertError } = await supabase
    .from('user_fitness_data')
    .upsert(
      {
        user_id: userId,
        user_profile: merged.userProfile,
        active_plan_id: merged.activePlanId,
        workout_plans: merged.workoutPlans,
        workout_logs: merged.workoutLogs,
        body_metrics: merged.bodyMetrics,
        custom_exercises: merged.customExercises,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );

  if (upsertError) {
    throw new Error(upsertError.message);
  }

  const now = Date.now();
  saveLastSyncedAt(now);
  window.dispatchEvent(
    new CustomEvent<{ syncedAt: number; userProfile: UserProfile | null }>(
      CLOUD_SYNCED_EVENT,
      { detail: { syncedAt: now, userProfile: merged.userProfile } },
    ),
  );
  return now;
}

/**
 * 背景單向推送目前本機最新狀態至雲端（防抖 1.5 秒，避免頻繁請求）。
 */
export async function pushLocalSnapshotToCloud(userId: string): Promise<number> {
  if (!supabase) return Date.now();
  const local = await readLocalSnapshot();
  const { error } = await supabase.from('user_fitness_data').upsert(
    {
      user_id: userId,
      user_profile: local.userProfile,
      active_plan_id: local.activePlanId,
      workout_plans: local.workoutPlans,
      workout_logs: local.workoutLogs,
      body_metrics: local.bodyMetrics,
      custom_exercises: local.customExercises,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) {
    throw new Error(error.message);
  }
  const now = Date.now();
  saveLastSyncedAt(now);
  return now;
}

export function scheduleCloudPush(userId: string): void {
  if (!supabase || isApplyingRemotePull) return;
  if (pushDebounceTimer !== null) {
    window.clearTimeout(pushDebounceTimer);
  }
  pushDebounceTimer = window.setTimeout(() => {
    pushDebounceTimer = null;
    void pushLocalSnapshotToCloud(userId).catch(() => {
      // Silent background sync retry on next edit/manual sync
    });
  }, 1500);
}

export async function signInWithGoogleOAuth(): Promise<void> {
  if (!supabase) {
    throw new Error('尚未設定 Supabase 連線環境變數');
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function signOutCloudAuth(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export function useCloudAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(
    isSupabaseConfigured,
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(() =>
    getLastSyncedAt(),
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const runSync = useCallback(async (userId: string) => {
    setIsSyncing(true);
    setSyncError(null);
    try {
      const ts = await syncAllDataWithCloud(userId);
      setLastSyncedAt(ts);
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : '雲端同步失敗，請稍後再試',
      );
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    const client = supabase;

    async function initSession() {
      try {
        const {
          data: { session },
        } = await client.auth.getSession();
        if (!mounted) return;
        const currentUser = session?.user ?? null;
        setUser(currentUser);
        if (currentUser) {
          void runSync(currentUser.id);
        }
      } catch {
        // Ignore session fetch error when offline
      } finally {
        if (mounted) setIsLoadingAuth(false);
      }
    }

    void initSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      setIsLoadingAuth(false);
      if (event === 'SIGNED_IN' && nextUser) {
        void runSync(nextUser.id);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [runSync]);

  useEffect(() => {
    if (!user) return;
    const onLocalChange = () => {
      scheduleCloudPush(user.id);
    };
    const onCloudSynced = (event: Event) => {
      const ts = (event as CustomEvent<{ syncedAt?: number }>).detail?.syncedAt;
      if (ts) setLastSyncedAt(ts);
    };

    window.addEventListener(LOCAL_DATA_CHANGED_EVENT, onLocalChange);
    window.addEventListener(CLOUD_SYNCED_EVENT, onCloudSynced);
    return () => {
      window.removeEventListener(LOCAL_DATA_CHANGED_EVENT, onLocalChange);
      window.removeEventListener(CLOUD_SYNCED_EVENT, onCloudSynced);
    };
  }, [user]);

  const signInWithGoogle = useCallback(async () => {
    setSyncError(null);
    try {
      await signInWithGoogleOAuth();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Google 登入失敗');
    }
  }, []);

  const signOut = useCallback(async () => {
    setSyncError(null);
    await signOutCloudAuth();
    setUser(null);
  }, []);

  const syncNow = useCallback(async () => {
    if (!user) return;
    await runSync(user.id);
  }, [user, runSync]);

  return {
    isConfigured: isSupabaseConfigured,
    user,
    isLoadingAuth,
    isSyncing,
    lastSyncedAt,
    syncError,
    signInWithGoogle,
    signOut,
    syncNow,
  };
}
