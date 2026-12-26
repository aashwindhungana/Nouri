import { all, get } from '../db/database';
import { GRAMS_PER } from '../utils/units';

/**
 * Nutrition calculation domain.
 *
 * Assumptions (per the food-data-engineering and software-quality skills):
 * - A food record's nutrient values are expressed for its serving basis.
 * - For 'per_100g' foods, divisor = 100 (values are per 100 g).
 * - For 'per_serving' foods, divisor = serving_size (values are per serving).
 * - Log entry amounts passed to nutrientTotalsForEntries are in grams.
 * - Missing foods or missing nutrient values are skipped (reported as unknown
 *   by the UI), never treated as zero.
 */

export function foodNutrientDensities(db: any, foodId: string): Record<string, number> {
  const food = get(db, 'SELECT serving_basis, serving_size FROM foods WHERE id = ?', [foodId]);
  if (!food) {
    return {};
  }
  let divisor: number;
  if (food.serving_basis === 'per_100g') {
    divisor = 100;
  } else {
    divisor = food.serving_size && food.serving_size > 0 ? food.serving_size : 1;
  }
  const rows = all(db, `SELECT nutrient_id, amount FROM food_nutrient_values WHERE food_id = ?`, [foodId]);
  const densities: Record<string, number> = {};
  for (const r of rows) {
    if (typeof r.amount === 'number' && Number.isFinite(r.amount)) {
      densities[r.nutrient_id] = r.amount / divisor;
    }
  }
  return densities;
}

export interface LoggedQuantity {
  food_id: string;
  amount: number; // in grams
}

export function nutrientTotalsForEntries(
  db: any,
  entries: LoggedQuantity[]
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const entry of entries) {
    if (!entry.food_id || !Number.isFinite(entry.amount)) continue;
    const densities = foodNutrientDensities(db, entry.food_id);
    for (const nutrientId of Object.keys(densities)) {
      const perGram = densities[nutrientId];
      if (perGram === undefined || perGram === null) continue;
      totals[nutrientId] = (totals[nutrientId] ?? 0) + perGram * entry.amount;
    }
  }
  return totals;
}

export function gramsForLogEntry(row: { amount: number | null; unit: string | null }): number | null {
  if (row.amount == null || row.amount <= 0) return null;
  if (!row.unit || !(row.unit in GRAMS_PER)) return null;
  return row.amount * GRAMS_PER[row.unit];
}

export function dailyNutrientTotals(db: any, date: string): Record<string, number> {
  const rows = all(db, `SELECT food_id, amount, unit FROM food_log_entries WHERE date = ?`, [date]);
  const entries: Array<{ food_id: string; amount: number }> = [];
  for (const r of rows) {
    if (!r.food_id) continue;
    const grams = gramsForLogEntry(r);
    if (grams == null) continue;
    entries.push({ food_id: r.food_id, amount: grams });
  }
  return nutrientTotalsForEntries(db, entries);
}
