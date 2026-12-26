import { all, get, run } from '../db/database';
import { foodNutrientDensities, gramsForLogEntry } from './nutrition';
import { GRAMS_PER } from '../utils/units';

/**
 * Recipe domain.
 *
 * A recipe is a list of ingredients; each ingredient maps to a food (raw or
 * cooked as recorded) with an amount and unit. Recipe nutrient totals are the
 * sum over ingredients of (ingredient grams × food's per-gram density).
 * Scaling: ingredient amounts are used as recorded; the per-serving total is
 * total / servings.
 * Unknown contributions (missing food, non-mass units, missing nutrient
 * values) are skipped and reported as unknown by the UI — never treated as
 * zero.
 */

export interface RecipeRow {
  id: string;
  name: string;
  servings: number;
  data_quality: string;
}

export function getRecipes(db: any): RecipeRow[] {
  return all(db, `SELECT id, name, servings, data_quality FROM recipes ORDER BY name;`) as RecipeRow[];
}

export function createRecipe(db: any, name: string, servings: number): string {
  const id = 'recipe-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  run(db, `INSERT INTO recipes (id, name, servings, data_quality) VALUES (?, ?, ?, 'partial')`, [id, name, servings]);
  return id;
}

export function addRecipeIngredient(
  db: any,
  recipeId: string,
  foodId: string | null,
  amount: number | null,
  unit: string | null,
  note: string | null
): void {
  if (!recipeId || amount == null || !Number.isFinite(amount) || amount <= 0) return;
  run(db, `INSERT INTO recipe_ingredients (recipe_id, food_id, amount, unit, note) VALUES (?, ?, ?, ?, ?)`,
    [recipeId, foodId, amount, unit, note]);
}

export interface RecipeIngredientRow {
  food_id: string | null;
  amount: number | null;
  unit: string | null;
  note: string | null;
}

export function getRecipeIngredients(db: any, recipeId: string): RecipeIngredientRow[] {
  return all(db, `SELECT food_id, amount, unit, note FROM recipe_ingredients WHERE recipe_id = ? ORDER BY rowid;`, [recipeId]) as RecipeIngredientRow[];
}

export interface RecipeTotals {
  totals: Record<string, number>; // per the recorded ingredient amounts
  perServing: Record<string, number>; // totals / servings
  knownIngredients: number;
  unknownIngredients: number;
}

export function recipeNutrientTotals(db: any, recipe: RecipeRow): RecipeTotals {
  const ingredients = getRecipeIngredients(db, recipe.id);
  const totals: Record<string, number> = {};
  let known = 0;
  let unknown = 0;
  for (const ing of ingredients) {
    if (!ing.food_id || ing.amount == null || !Number.isFinite(ing.amount) || ing.amount <= 0) {
      unknown++;
      continue;
    }
    let grams: number | null = null;
    if (ing.unit && ing.unit in GRAMS_PER) {
      grams = ing.amount * GRAMS_PER[ing.unit];
    } else if (!ing.unit) {
      grams = null;
    }
    if (grams == null || grams <= 0) {
      unknown++;
      continue;
    }
    known++;
    const densities = foodNutrientDensities(db, ing.food_id);
    for (const nutrientId of Object.keys(densities)) {
      const perGram = densities[nutrientId];
      if (perGram === undefined || perGram === null) continue;
      totals[nutrientId] = (totals[nutrientId] ?? 0) + perGram * grams;
    }
  }
  const servings = recipe.servings && recipe.servings > 0 ? recipe.servings : 1;
  const perServing: Record<string, number> = {};
  for (const [nid, total] of Object.entries(totals)) {
    perServing[nid] = total / servings;
  }
  return { totals, perServing, knownIngredients: known, unknownIngredients: unknown };
}
