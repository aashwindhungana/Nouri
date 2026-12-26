import { join } from 'node:path';
import { beforeAll, describe, it, expect } from 'vitest';
import initSqlJs from 'sql.js';
import schemaSql from '../../src/db/migrations/0001_schema.sql?raw';
import { analyzeVariety } from '../../src/domain/variety';

let db: any;

beforeAll(async () => {
  const SQL = await initSqlJs({
    locateFile: (file: string) => join(process.cwd(), 'node_modules', 'sql.js', 'dist', file),
  });
  db = new SQL.Database();
  db.run(schemaSql);
  db.run(`INSERT INTO food_log_entries (id, date, meal, food_id, amount, unit, note)
    VALUES ('log-1', '2026-01-01', 'lunch', 'food-rice', 100, 'g', null)`);
});

describe('analyzeVariety', () => {
  it('reports distinct foods, categories, meal counts, and suggestions', () => {
    const a = analyzeVariety(db, '2026-01-01');
    expect(a.totalEntries).toBe(1);
    expect(a.distinctFoods).toBe(1);
    expect(a.distinctDays).toBe(1);
    expect(a.loggedCategories).toContain('grain');
    expect(a.missingCategories).toContain('legume');
    expect(a.meals.find((m) => m.meal === 'lunch')?.count).toBe(1);
    expect(a.suggestions.some((s) => s.includes('legume'))).toBe(true);
  });

  it('reports no entries for an empty date', () => {
    const a = analyzeVariety(db, '2026-01-02');
    expect(a.totalEntries).toBe(0);
    expect(a.suggestions[0]).toContain('No food logged');
  });
});
