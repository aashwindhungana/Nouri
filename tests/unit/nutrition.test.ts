import { join } from 'node:path';
import { beforeAll, describe, it, expect } from 'vitest';
import initSqlJs from 'sql.js';
import schemaSql from '../../src/db/migrations/0001_schema.sql?raw';
import { foodNutrientDensities, nutrientTotalsForEntries } from '../../src/domain/nutrition';

let db: any;

beforeAll(async () => {
  const SQL = await initSqlJs({
    locateFile: (file: string) => join(process.cwd(), 'node_modules', 'sql.js', 'dist', file),
  });
  db = new SQL.Database();
  db.run(schemaSql);

  db.run(`INSERT INTO nutrients (id, name, unit) VALUES ('energy-kcal', 'Energy', 'kcal')`);
  db.run(`INSERT INTO foods (id, name, normalized_name, category, is_branded, serving_basis, serving_size, data_quality)
    VALUES ('food-rice-test', 'Rice', 'rice', 'grain', 0, 'per_100g', 100, 'complete')`);
  db.run(`INSERT INTO food_nutrient_values (food_id, nutrient_id, amount) VALUES ('food-rice-test', 'energy-kcal', 130)`);
});

describe('foodNutrientDensities', () => {
  it('returns amount per gram for a per_100g food', () => {
    const densities = foodNutrientDensities(db, 'food-rice-test');
    expect(densities['energy-kcal']).toBeCloseTo(1.3, 5); // 130 kcal per 100 g
  });

  it('returns empty for an unknown food', () => {
    const densities = foodNutrientDensities(db, 'does-not-exist');
    expect(densities).toEqual({});
  });
});

describe('nutrientTotalsForEntries', () => {
  it('scales per-gram density by the logged grams', () => {
    const totals = nutrientTotalsForEntries(db, [{ food_id: 'food-rice-test', amount: 50 }]);
    expect(totals['energy-kcal']).toBeCloseTo(65, 5); // 1.3 * 50 g
  });

  it('ignores entries with missing food ids', () => {
    const totals = nutrientTotalsForEntries(db, [{ food_id: '', amount: 10 }]);
    expect(totals).toEqual({});
  });
});
