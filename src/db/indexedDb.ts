import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  Exercise,
  FormAnalysisReport,
  MovementArchetype,
  WorkoutLog,
} from '../types/fitness';

const DB_NAME = 'ironflow-ai-db';
const DB_VERSION = 1;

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
  return db.put('workoutLogs', log);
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
