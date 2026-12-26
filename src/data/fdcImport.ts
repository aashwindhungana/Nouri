import { run, all, get } from '../db/database';
import { fetchFoodById, parseFdcFood, normalizeName, searchFoodsOnline } from './fdc';

export const FDC_SOURCE_ID = 'src-usda-fdc';
export const FDC_SOURCE_NAME = 'USDA FoodData Central';
export const FDC_SOURCE_URL = 'https://api.nal.usda.gov/fdc/v1';

/**
 * Duplicate resolution: find an existing food by normalized name or alias.
 */
export function resolveExistingFoodId(db: any, name: string): string | null {
  const norm = normalizeName(name);
  const byNorm = get(db, 'SELECT id FROM foods WHERE normalized_name = ?', [norm]);
  if (byNorm) return byNorm.id;
  const aliasRows = all(db, 'SELECT canonical_food_id FROM food_aliases WHERE alias = ?', [norm]);
  if (aliasRows.length > 0) return aliasRows[0].canonical_food_id;
  return null;
}

/** Ensure the FDC source row exists; return its id. */
export function ensureFdcSource(db: any, dataset?: string): string {
  const retrievedAt = new Date().toISOString();
  run(db, `INSERT OR IGNORE INTO food_sources (id, name, url, dataset, version, retrieved_at)
    VALUES (?, ?, ?, ?, NULL, ?)`,
    [FDC_SOURCE_ID, FDC_SOURCE_NAME, FDC_SOURCE_URL, dataset || FDC_SOURCE_NAME, retrievedAt]);
  return FDC_SOURCE_ID;
}

/**
 * Map an FDC food's serving info to the local serving-basis contract:
 * - per_100g when the serving unit is g and the serving size is 100
 * - per_serving otherwise (values are per the recorded serving size)
 */
export function servingBasisInfo(servingSize: number | null, servingUnit: string | null): { basis: string; size: number } {
  if (servingUnit === 'g' && servingSize === 100) {
    return { basis: 'per_100g', size: 100 };
  }
  const size = servingSize && servingSize > 0 ? servingSize : 1;
  return { basis: 'per_serving', size };
}

/** Insert a nutrient definition (idempotent). */
export function ensureNutrient(db: any, nutrient: { id: string; name: string; unit: string }): void {
  run(db, `INSERT OR IGNORE INTO nutrients (id, name, unit) VALUES (?, ?, ?)`,
    [nutrient.id, nutrient.name || nutrient.id, nutrient.unit || 'unknown']);
}

/** Insert a food_nutrient_values row (idempotent via primary key). */
export function ensureFoodNutrientValue(db: any, foodId: string, nutrientId: string, amount: number): void {
  run(db, `INSERT OR IGNORE INTO food_nutrient_values (food_id, nutrient_id, amount) VALUES (?, ?, ?)`,
    [foodId, nutrientId, amount]);
}

/**
 * Fetch the full FDC food profile and persist it.
 * Returns the local food id (existing id if the food was already imported).
 */
export async function importFoodFromFdc(fdcId: number, db: any, apiKey: string): Promise<string> {
  const food = await fetchFoodById(fdcId, apiKey);
  const parsed = parseFdcFood(food);

  // Duplicate resolution: skip if a food with the same normalized name or
  // alias already exists.
  const existingId = resolveExistingFoodId(db, parsed.name);
  if (existingId) {
    // Register the normalized name as an alias if it is new.
    const norm = normalizeName(parsed.name);
    const aliasRows = all(db, 'SELECT canonical_food_id FROM food_aliases WHERE alias = ?', [norm]);
    if (aliasRows.length === 0) {
      run(db, `INSERT OR IGNORE INTO food_aliases (alias, canonical_food_id) VALUES (?, ?)`,
        [norm, existingId]);
    }
    return existingId;
  }

  const sourceId = ensureFdcSource(db, parsed.dataType || 'Foundation');

  // Data quality: 'complete' only if every listed nutrient has a numeric
  // amount; otherwise values are missing and must remain unknown.
  const allAmountsPresent = parsed.nutrients.length > 0 && parsed.nutrients.every((n) => n.amount !== null);

  // Insert nutrient definitions.
  const seenNutrientIds = new Set<string>();
  for (const n of parsed.nutrients) {
    if (seenNutrientIds.has(n.id)) continue;
    seenNutrientIds.add(n.id);
    ensureNutrient(db, { id: n.id, name: n.name, unit: n.unit });
  }

  // Insert the food.
  const foodId = `fdc-${fdcId}`;
  const { basis, size } = servingBasisInfo(parsed.servingSize, parsed.servingUnit);
  run(db, `INSERT INTO foods (id, source_id, external_id, name, normalized_name, category, is_branded, raw_food_id, edible_portion_of, serving_basis, serving_size, data_quality, notes)
    VALUES (?, ?, ?, ?, ?, ?, 0, NULL, NULL, ?, ?, ?, NULL)`,
    [foodId, sourceId, String(fdcId), parsed.name, normalizeName(parsed.name), parsed.dataType || null, basis, size, allAmountsPresent ? 'complete' : 'partial']);

  // Insert nutrient values (only where an amount was recorded).
  for (const n of parsed.nutrients) {
    if (n.amount !== null && n.amount !== undefined) {
      ensureFoodNutrientValue(db, foodId, n.id, n.amount);
    }
  }

  // Register the normalized name as an alias for search/duplicate resolution.
  run(db, `INSERT OR IGNORE INTO food_aliases (alias, canonical_food_id) VALUES (?, ?)`,
    [normalizeName(parsed.name), foodId]);

  return foodId;
}

/**
 * Search the FDC API and import the full profiles of the found foods.
 */
export async function importFoodsFromSearch(query: string, db: any, apiKey: string): Promise<{ imported: number; skipped: number }> {
  const results = await searchFoodsOnline(query, apiKey);
  let imported = 0;
  let skipped = 0;
  for (const r of results) {
    try {
      await importFoodFromFdc(r.fdcId, db, apiKey);
      imported++;
    } catch {
      skipped++;
    }
  }
  return { imported, skipped };
}
