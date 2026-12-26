import { join } from 'node:path';
import { beforeAll, describe, it, expect } from 'vitest';
import initSqlJs from 'sql.js';
import schemaSql from '../../src/db/migrations/0001_schema.sql?raw';
import { createRecipe, addRecipeIngredient, getRecipes, recipeNutrientTotals } from '../../src/domain/recipes';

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

  const recipeId = createRecipe(db, 'Test recipe', 2);
  addRecipeIngredient(db, recipeId, 'food-rice-test', 100, 'g', null);
  // An ingredient with a missing food is unknown.
  addRecipeIngredient(db, recipeId, null, 50, 'g', null);
});

describe('recipeNutrientTotals', () => {
  it('sums ingredient contributions and scales per serving', () => {
    const recipes = getRecipes(db);
    const recipe = recipes.find((r: any) => r.name === 'Test recipe') as any;
    expect(recipe).toBeTruthy();
    const totals = recipeNutrientTotals(db, recipe);
    // 100 g of rice at 1.3 kcal/g = 130 kcal for the recorded amounts.
    expect(totals.totals['energy-kcal']).toBeCloseTo(130, 5);
    expect(totals.perServing['energy-kcal']).toBeCloseTo(65, 5); // / 2 servings
    expect(totals.knownIngredients).toBe(1);
    expect(totals.unknownIngredients).toBe(1);
  });
});
