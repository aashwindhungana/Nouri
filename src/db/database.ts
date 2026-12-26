import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import schemaSql from './migrations/0001_schema.sql?raw';
import nepaliSql from './migrations/0002_nepali_foods.sql?raw';
import nepaliExtraSql from './migrations/0003_nepali_extra.sql?raw';

const DB_NAME = 'nouri';
const DB_KEY = 'db';

let SQL: any = null;

function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_KEY)) {
        db.createObjectStore(DB_KEY);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveToIndexedDB(db: any): Promise<void> {
  const bytes = db.export();
  const idb = await openIndexedDB();
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(DB_KEY, 'readwrite');
    tx.objectStore(DB_KEY).put(bytes, DB_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Writes (via run()) must reach IndexedDB, otherwise a refresh loses data
// written after init. Debounce persists to the latest state; a no-op outside
// the browser (unit tests use in-memory databases).
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let persistDb: any = null;

export function schedulePersist(db: any): void {
  if (typeof indexedDB === 'undefined') return;
  persistDb = db;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    const target = persistDb;
    persistTimer = null;
    if (target) saveToIndexedDB(target).catch(() => {});
  }, 250);
}

export function persistDatabase(db: any): Promise<void> {
  return saveToIndexedDB(db);
}

async function loadFromIndexedDB(): Promise<Uint8Array | null> {
  const idb = await openIndexedDB();
  return new Promise<Uint8Array | null>((resolve, reject) => {
    const tx = idb.transaction(DB_KEY, 'readonly');
    const store = tx.objectStore(DB_KEY);
    const req = store.get(DB_KEY);
    req.onsuccess = () => {
      if (req.result) {
        resolve(req.result as Uint8Array);
      } else {
        resolve(null);
      }
    };
    req.onerror = () => reject(req.error);
  });
}

export function ensureSchema(db: any): void {
  db.run(`CREATE TABLE IF NOT EXISTS schema_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
  const row = all(db, `SELECT value FROM schema_meta WHERE key = 'schema_version'`);
  if (!row || !row[0] || row[0].value !== '3') {
    db.run(nepaliSql);
    db.run(nepaliExtraSql);
    run(db, `INSERT INTO schema_meta (key, value) VALUES ('schema_version', '3')
      ON CONFLICT(key) DO UPDATE SET value = '3'`);
  }
}

export async function initDatabase(): Promise<any> {
  if (!SQL) {
    SQL = await initSqlJs({ locateFile: () => wasmUrl });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => {
      if (persistDb) saveToIndexedDB(persistDb).catch(() => {});
    });
  }
  const saved = await loadFromIndexedDB();
  const db = new SQL.Database(saved ?? undefined);
  if (!saved) {
    db.run(schemaSql);
  }
  ensureSchema(db);
  await saveToIndexedDB(db);
  return db;
}

export function exec(db: any, sql: string): void {
  db.run(sql);
}

export function all<T = any>(db: any, sql: string, params: any[] = []): T[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function get(db: any, sql: string, params: any[] = []): any | null {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    if (stmt.step()) {
      return stmt.getAsObject();
    }
    return null;
  } finally {
    stmt.free();
  }
}

export function run(db: any, sql: string, params: any[] = []): void {
  db.run(sql, params);
  schedulePersist(db);
}
