import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import { migrateDatabase } from "./migrations";

const DATABASE_NAME = "stationery-pos.db";
let databasePromise: Promise<SQLiteDatabase> | undefined;

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await migrateDatabase(db);
}

export function getDatabase(): Promise<SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = openDatabaseAsync(DATABASE_NAME).then(async (db) => {
      try {
        await initializeDatabase(db);
        return db;
      } catch (error) {
        databasePromise = undefined;
        await db.closeAsync();
        throw error;
      }
    });
  }
  return databasePromise;
}
