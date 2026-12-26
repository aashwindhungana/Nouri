import { join } from 'node:path';
import { beforeAll, describe, it, expect } from 'vitest';
import initSqlJs from 'sql.js';
import schemaSql from '../../src/db/migrations/0001_schema.sql?raw';
import { exportDatabaseJson, exportFoodLogCsv } from '../../src/domain/export';

let db: any;

beforeAll(async () => {
  const SQL = await initSqlJs({
    locateFile: (file: string) => join(process.cwd(), 'node_modules', 'sql.js', 'dist', file),
  });
  db = new SQL.Database();
  db.run(schemaSql);
  db.run(`INSERT INTO food_log_entries (id, date, meal, food_id, amount, unit, note)
    VALUES ('log-1', '2026-01-01', 'lunch', 'food-rice', 100, 'g', 'note, with comma')`);
});

describe('exportDatabaseJson', () => {
  it('produces parseable JSON with the food log', () => {
    const parsed = JSON.parse(exportDatabaseJson(db));
    expect(parsed.exportedAt).toBeTruthy();
    expect(parsed.logEntries).toHaveLength(1);
    expect(parsed.logEntries[0].food_id).toBe('food-rice');
    expect(Array.isArray(parsed.foods)).toBe(true);
  });
});

describe('exportFoodLogCsv', () => {
  it('produces a header and a quoted row for values with commas', () => {
    const csv = exportFoodLogCsv(db);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('date,meal,food,amount,unit,note');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"note, with comma"');
    expect(lines[1]).toContain('Rice');
  });
});
