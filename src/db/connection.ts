import { initDatabase } from './database';

let dbPromise: Promise<any> | null = null;

export function getDb(): Promise<any> {
  if (!dbPromise) {
    dbPromise = initDatabase();
  }
  return dbPromise;
}
