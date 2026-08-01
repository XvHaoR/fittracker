import * as SQLite from 'expo-sqlite';
import { CREATE_TABLES_SQL, DATABASE_NAME } from './schemaSql';

export { CREATE_TABLES_SQL, DATABASE_NAME };

export async function initializeDatabase(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(CREATE_TABLES_SQL);
}
