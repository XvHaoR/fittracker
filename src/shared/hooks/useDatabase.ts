import { useEffect, useState } from 'react';
import * as SQLite from 'expo-sqlite';
import { initializeDatabase, DATABASE_NAME } from '../../database/schema';
import { initializeServices, DatabaseServices } from '../../database/services';

let db: SQLite.SQLiteDatabase | null = null;
let services: DatabaseServices | null = null;

export function useDatabase() {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    async function init() {
      try {
        if (!db) {
          db = await SQLite.openDatabaseAsync(DATABASE_NAME);
          await initializeDatabase(db);
          services = initializeServices(db);
          const profile = await services.userProfile.ensurePrimaryProfile();
          try {
            await services.runSession.interruptStaleActiveRuns(profile.id);
          } catch {
            // Stale-session recovery must never block app startup.
          }
        }
        setIsReady(true);
      } catch (e) {
        setError(e as Error);
      }
    }
    init();
  }, []);

  return { db, services, isReady, error };
}

export function getDatabase(): SQLite.SQLiteDatabase {
  if (!db) {
    throw new Error('Database not initialized. Call useDatabase() first.');
  }
  return db;
}

export function getServices(): DatabaseServices {
  if (!services) {
    throw new Error('Services not initialized. Call useDatabase() first.');
  }
  return services;
}
