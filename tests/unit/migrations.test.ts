import { join } from 'node:path';
import { beforeAll, describe, it, expect } from 'vitest';
import initSqlJs from 'sql.js';
import schemaSql from '../../src/db/migrations/0001_schema.sql?raw';
import { ensureSchema } from '../../src/db/database';

let db: any;

function count(sql: string): number {
  const stmt = db.prepare(sql);
  try {
    stmt.step();
    return stmt.getAsObject().c;
  } finally {
    stmt.free();
  }
}

beforeAll(async () => {
  const SQL = await initSqlJs({
    locateFile: (file: string) => join(process.cwd(), 'node_modules', 'sql.js', 'dist', file),
  });
  db = new SQL.Database();
  db.run(schemaSql);
});

describe('ensureSchema migrations', () => {
  it('applies the Nepali seed migrations to a fresh database', () => {
    ensureSchema(db);
    const names = count(`SELECT COUNT(*) AS c FROM foods WHERE id IN ('food-gundruk', 'food-momo', 'food-potato', 'food-onion', 'food-garlic', 'food-ginger')`);
    expect(names).toBe(6);
    expect(count(`SELECT COUNT(*) AS c FROM schema_meta WHERE key = 'schema_version' AND value = '3'`)).toBe(1);
  });

  it('is idempotent on a second run', () => {
    const before = count(`SELECT COUNT(*) AS c FROM foods`);
    ensureSchema(db);
    expect(count(`SELECT COUNT(*) AS c FROM foods`)).toBe(before);
  });
});
