import { join } from 'node:path';
import { beforeAll, describe, it, expect, vi } from 'vitest';
import initSqlJs from 'sql.js';
import schemaSql from '../../src/db/migrations/0001_schema.sql?raw';
import { parseFdcFood } from '../../src/data/fdc';
import { importFoodFromFdc, resolveExistingFoodId } from '../../src/data/fdcImport';

let db: any;
let fetchMock: ReturnType<typeof vi.fn>;

const API_KEY = 'test-key';

const riceFoodResponse = {
  fdcId: 173252,
  name: 'Rice, white, long-grain',
  description: 'Rice, white, long-grain',
  dataType: 'Foundation',
  servings: 1,
  servingSize: 100,
  servingUnit: 'g',
  nutrients: [
    { id: '1003', name: 'Energy', unit: 'kcal', amount: 130.0 },
    { id: '2000', name: 'Protein', unit: 'g', amount: 2.7 },
  ],
};

const cookedFoodResponse = {
  fdcId: 173253,
  name: 'Rice, white, cooked',
  description: 'Rice, white, cooked',
  dataType: 'Foundation',
  servings: 1,
  servingSize: 100,
  servingUnit: 'g',
  nutrients: [
    { id: '1003', name: 'Energy', unit: 'kcal', amount: 125.0 },
  ],
};

function q(sql: string, params: any[] = []): any | null {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    if (stmt.step()) return stmt.getAsObject();
    return null;
  } finally {
    stmt.free();
  }
}

function qall(sql: string, params: any[] = []): any[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: any[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    return rows;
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

  fetchMock = vi.fn(async (url: any) => {
    if (String(url).includes('/foods/search')) {
      return { ok: true, json: async () => ({ foods: [{ fdcId: 173252, description: 'Rice, white, long-grain' }] }) };
    }
    if (String(url).includes('/foods/173252')) {
      return { ok: true, json: async () => riceFoodResponse };
    }
    if (String(url).includes('/foods/173253')) {
      return { ok: true, json: async () => cookedFoodResponse };
    }
    throw new Error('unexpected url ' + url);
  });
  (globalThis as any).fetch = fetchMock;
});

describe('parseFdcFood', () => {
  it('parses name, serving info and nutrients', () => {
    const f = parseFdcFood(riceFoodResponse);
    expect(f.fdcId).toBe(173252);
    expect(f.name).toBe('Rice, white, long-grain');
    expect(f.dataType).toBe('Foundation');
    expect(f.servingSize).toBe(100);
    expect(f.servingUnit).toBe('g');
    expect(f.nutrients).toHaveLength(2);
    expect(f.nutrients[0]).toEqual({ id: '1003', name: 'Energy', unit: 'kcal', amount: 130.0 });
    expect(f.nutrients[1].amount).toBe(2.7);
  });

  it('accepts a wrapped nutrient object', () => {
    const f = parseFdcFood({
      fdcId: 1,
      name: 'Test',
      nutrients: [{ nutrient: { id: '1003', name: 'Energy', unit: 'kcal', amount: 10 } }],
    });
    expect(f.nutrients[0].id).toBe('1003');
    expect(f.nutrients[0].amount).toBe(10);
  });

  it('treats a missing amount as null (unknown)', () => {
    const f = parseFdcFood({ fdcId: 2, name: 'X', nutrients: [{ id: '1003', name: 'Energy', unit: 'kcal' }] });
    expect(f.nutrients[0].amount).toBeNull();
  });
});

describe('importFoodFromFdc', () => {
  it('imports the full nutrient profile with provenance', async () => {
    const id = await importFoodFromFdc(173252, db, API_KEY);
    expect(id).toBe('fdc-173252');

    const food = q(`SELECT * FROM foods WHERE id = 'fdc-173252'`);
    expect(food.name).toBe('Rice, white, long-grain');
    expect(food.source_id).toBe('src-usda-fdc');
    expect(food.external_id).toBe('173252');
    expect(food.serving_basis).toBe('per_100g');
    expect(food.serving_size).toBe(100);
    expect(food.data_quality).toBe('complete');

    const values = qall(`SELECT nutrient_id, amount FROM food_nutrient_values WHERE food_id = 'fdc-173252' ORDER BY nutrient_id`);
    expect(values).toEqual([
      { nutrient_id: '1003', amount: 130.0 },
      { nutrient_id: '2000', amount: 2.7 },
    ]);

    // Nutrient definitions were stored with FDC ids.
    const n1003 = q(`SELECT * FROM nutrients WHERE id = '1003'`);
    expect(n1003.name).toBe('Energy');
    expect(n1003.unit).toBe('kcal');
  });

  it('does not duplicate an already imported food', async () => {
    const id = await importFoodFromFdc(173252, db, API_KEY);
    expect(id).toBe('fdc-173252');
    const count = q(`SELECT COUNT(*) AS c FROM foods WHERE id = 'fdc-173252'`);
    expect(count.c).toBe(1);
  });

  it('marks a food partial when a nutrient has no amount', async () => {
    fetchMock.mockImplementationOnce(async (url: any) => {
      if (String(url).includes('/foods/999')) {
        return { ok: true, json: async () => ({
          fdcId: 999,
          name: 'Partial food',
          dataType: 'Foundation',
          servings: 1,
          servingSize: 100,
          servingUnit: 'g',
          nutrients: [{ id: '1003', name: 'Energy', unit: 'kcal' }],
        }) };
      }
      return { ok: true, json: async () => riceFoodResponse };
    });
    const id = await importFoodFromFdc(999, db, API_KEY);
    const row = q(`SELECT data_quality FROM foods WHERE id = ?`, [id]);
    expect(row.data_quality).toBe('partial');
    const vals = q(`SELECT COUNT(*) AS c FROM food_nutrient_values WHERE food_id = ?`, [id]);
    expect(vals.c).toBe(0);
  });

  it('keeps raw and cooked foods as separate records', async () => {
    const rawId = await importFoodFromFdc(173252, db, API_KEY);
    const cookedId = await importFoodFromFdc(173253, db, API_KEY);
    expect(rawId).toBe('fdc-173252');
    expect(cookedId).toBe('fdc-173253');

    const raw = q(`SELECT id, name FROM foods WHERE id = 'fdc-173252'`);
    const cooked = q(`SELECT id, name FROM foods WHERE id = 'fdc-173253'`);
    expect(raw.id).toBe('fdc-173252');
    expect(cooked.id).toBe('fdc-173253');
    expect(cooked.name).toBe('Rice, white, cooked');

    // No alias should link the cooked form to the raw form.
    const alias = q(`SELECT canonical_food_id FROM food_aliases WHERE alias = 'rice, white, cooked'`);
    expect(alias.canonical_food_id).toBe('fdc-173253');
  });

  it('resolveExistingFoodId matches by normalized name and alias', () => {
    expect(resolveExistingFoodId(db, 'Rice, White, Long-Grain')).toBe('fdc-173252');
    expect(resolveExistingFoodId(db, 'rice')).toBe('food-rice');
  });
});
