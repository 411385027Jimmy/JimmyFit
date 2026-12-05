import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  BodyMetricRecord,
  Exercise,
  FormAnalysisReport,
  MovementArchetype,
  WorkoutLog,
  WorkoutPlan,
  WorkoutSet,
} from '../types/fitness';

const DB_NAME = 'ironflow-ai-db';
const DB_VERSION = 2;

function emitLocalDataChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ironflow:local-data-changed'));
  }
}

interface IronFlowDB extends DBSchema {
  exercises: {
    key: string;
    value: Exercise;
    indexes: { 'by-archetype': MovementArchetype };
  };
  workoutLogs: {
    key: string;
    value: WorkoutLog;
    indexes: {
      'by-date': string;
      'by-createdAt': number;
    };
  };
  analysisReports: {
    key: string;
    value: FormAnalysisReport;
    indexes: {
      'by-exerciseId': string;
      'by-createdAt': number;
    };
  };
  workoutPlans: {
    key: string;
    value: WorkoutPlan;
    indexes: {
      'by-updatedAt': number;
    };
  };
  body_metrics: {
    key: string;
    value: BodyMetricRecord;
    indexes: {
      'by-date': string;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<IronFlowDB>> | null = null;

/**
 * 取得單例 IndexedDB 連線實例
 */
export function getDB(): Promise<IDBPDatabase<IronFlowDB>> {
  if (!dbPromise) {
    dbPromise = openDB<IronFlowDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('exercises')) {
          const exerciseStore = db.createObjectStore('exercises', {
            keyPath: 'id',
          });
          exerciseStore.createIndex('by-archetype', 'archetype');
        }

        if (!db.objectStoreNames.contains('workoutLogs')) {
          const logStore = db.createObjectStore('workoutLogs', {
            keyPath: 'id',
          });
          logStore.createIndex('by-date', 'date');
          logStore.createIndex('by-createdAt', 'createdAt');
        }

        if (!db.objectStoreNames.contains('analysisReports')) {
          const reportStore = db.createObjectStore('analysisReports', {
            keyPath: 'id',
          });
          reportStore.createIndex('by-exerciseId', 'exerciseId');
          reportStore.createIndex('by-createdAt', 'createdAt');
        }

        if (!db.objectStoreNames.contains('workoutPlans')) {
          const planStore = db.createObjectStore('workoutPlans', {
            keyPath: 'id',
          });
          planStore.createIndex('by-updatedAt', 'updatedAt');
        }

        if (!db.objectStoreNames.contains('body_metrics')) {
          const metricStore = db.createObjectStore('body_metrics', {
            keyPath: 'date',
          });
          metricStore.createIndex('by-date', 'date');
        }
      },
      blocking(_currentVersion, _blockedVersion, event) {
        (event.target as IDBDatabase | null)?.close();
        dbPromise = null;
      },
      terminated() {
        dbPromise = null;
      },
    });
  }
  return dbPromise;
}

// ==========================================
// Exercises CRUD
// ==========================================

export async function seedExercisesIfEmpty(
  initialExercises: Exercise[],
): Promise<void> {
  const db = await getDB();
  const count = await db.count('exercises');
  if (count === 0 && initialExercises.length > 0) {
    const tx = db.transaction('exercises', 'readwrite');
    await Promise.all([
      ...initialExercises.map((ex) => tx.store.put(ex)),
      tx.done,
    ]);
  }
}

export async function getAllExercises(): Promise<Exercise[]> {
  const db = await getDB();
  return db.getAll('exercises');
}

export async function getExerciseById(
  id: string,
): Promise<Exercise | undefined> {
  const db = await getDB();
  return db.get('exercises', id);
}

// ==========================================
// Workout Logs CRUD
// ==========================================

export async function saveWorkoutLog(log: WorkoutLog): Promise<string> {
  const db = await getDB();
  const key = await db.put('workoutLogs', log);
  emitLocalDataChanged();
  return key;
}

export async function getAllWorkoutLogs(): Promise<WorkoutLog[]> {
  const db = await getDB();
  const logs = await db.getAllFromIndex('workoutLogs', 'by-createdAt');
  return logs.reverse();
}

export async function getWorkoutLogById(
  id: string,
): Promise<WorkoutLog | undefined> {
  const db = await getDB();
  return db.get('workoutLogs', id);
}

export async function deleteWorkoutLog(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('workoutLogs', id);
  emitLocalDataChanged();
}

/**
 * 讀取每個動作最近一次「已完成」的正式組紀錄，供課表顯示上次紀錄對照與雙重漸進加重提示
 */
export async function getLatestCompletedSetsByExercise(
  excludeLogId?: string,
): Promise<Record<string, WorkoutSet[]>> {
  const logs = await getAllWorkoutLogs(); // 已依 createdAt 由新到舊排序
  const latestMap: Record<string, WorkoutSet[]> = {};

  for (const log of logs) {
    if (excludeLogId && log.id === excludeLogId) continue;
    for (const exLog of log.exercises) {
      if (latestMap[exLog.exerciseId]) continue;
      const completedSets = exLog.sets.filter((s) => s.completed);
      if (completedSets.length > 0) {
        latestMap[exLog.exerciseId] = completedSets;
      }
    }
  }

  return latestMap;
}

// ==========================================
// Form Analysis Reports CRUD
// ==========================================

export async function saveAnalysisReport(
  report: FormAnalysisReport,
): Promise<string> {
  const db = await getDB();
  return db.put('analysisReports', report);
}

export async function getAllAnalysisReports(): Promise<FormAnalysisReport[]> {
  const db = await getDB();
  const reports = await db.getAllFromIndex('analysisReports', 'by-createdAt');
  return reports.reverse();
}

export async function getAnalysisReportById(
  id: string,
): Promise<FormAnalysisReport | undefined> {
  const db = await getDB();
  return db.get('analysisReports', id);
}

export async function getAnalysisReportsByExercise(
  exerciseId: string,
): Promise<FormAnalysisReport[]> {
  const db = await getDB();
  return db.getAllFromIndex('analysisReports', 'by-exerciseId', exerciseId);
}

export async function deleteAnalysisReport(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('analysisReports', id);
}

// ==========================================
// Workout Plans CRUD
// ==========================================

export async function saveWorkoutPlan(plan: WorkoutPlan): Promise<string> {
  const db = await getDB();
  const key = await db.put('workoutPlans', plan);
  emitLocalDataChanged();
  return key;
}

export async function getAllWorkoutPlans(): Promise<WorkoutPlan[]> {
  const db = await getDB();
  const plans = await db.getAllFromIndex('workoutPlans', 'by-updatedAt');
  return plans.reverse();
}

export async function deleteWorkoutPlan(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('workoutPlans', id);
  emitLocalDataChanged();
}

// ==========================================
// Body Metrics CRUD (Stage 2 Onboarding Sync & Stage 3 Analytics)
// ==========================================

export async function saveBodyMetric(
  record: BodyMetricRecord,
): Promise<string> {
  const db = await getDB();
  const key = await db.put('body_metrics', record);
  emitLocalDataChanged();
  return key;
}

export async function getAllBodyMetrics(): Promise<BodyMetricRecord[]> {
  const db = await getDB();
  const records = await db.getAllFromIndex('body_metrics', 'by-date');
  return records;
}

export async function deleteBodyMetric(date: string): Promise<void> {
  const db = await getDB();
  await db.delete('body_metrics', date);
  emitLocalDataChanged();
}
