import { all } from '../db/database';

const CATEGORY_LIST = ['grain', 'legume', 'vegetable', 'fruit', 'dairy', 'protein', 'fat', 'spice'];

export interface MealBreakdown {
  meal: string;
  count: number;
}

export interface VarietyAnalysis {
  totalEntries: number;
  distinctFoods: number;
  distinctDays: number;
  loggedCategories: string[];
  missingCategories: string[];
  meals: MealBreakdown[];
  suggestions: string[];
}

/**
 * Rule-based variety analysis over recorded food log entries.
 * No values are fabricated: only recorded foods/categories are reported.
 * Suggestions are additive and derived from the recorded category list.
 */
export function analyzeVariety(db: any, date?: string): VarietyAnalysis {
  let rows: any[];
  if (date) {
    rows = all(db, `SELECT l.food_id, l.meal, f.category FROM food_log_entries l
      LEFT JOIN foods f ON f.id = l.food_id
      WHERE l.date = ?`, [date]);
  } else {
    rows = all(db, `SELECT l.food_id, l.meal, f.category FROM food_log_entries l
      LEFT JOIN foods f ON f.id = l.food_id`);
  }

  const foodIds = new Set<string>();
  const categories = new Set<string>();
  const mealCounts: Record<string, number> = { breakfast: 0, lunch: 0, dinner: 0, snack: 0 };

  for (const r of rows) {
    if (r.food_id) {
      foodIds.add(r.food_id);
    }
    if (r.meal && mealCounts[r.meal] !== undefined) {
      mealCounts[r.meal]++;
    }
    if (r.category) {
      categories.add(r.category);
    }
  }

  const missingCategories = CATEGORY_LIST.filter((c) => !categories.has(c));

  const suggestions: string[] = [];
  if (foodIds.size === 0) {
    suggestions.push('No food logged yet. Add entries from the Log view.');
  } else {
    for (const c of missingCategories) {
      suggestions.push(`No logged foods from the “${c}” category yet — you could add one, e.g. a Spinach or Tomato entry if you eat them.`);
    }
  }

  let distinctDays = 0;
  if (!date) {
    const d = all(db, `SELECT COUNT(DISTINCT date) AS c FROM food_log_entries`);
    if (d.length > 0) distinctDays = d[0].c;
  } else {
    distinctDays = rows.length > 0 ? 1 : 0;
  }

  return {
    totalEntries: rows.length,
    distinctFoods: foodIds.size,
    distinctDays,
    loggedCategories: Array.from(categories),
    missingCategories,
    meals: [
      { meal: 'breakfast', count: mealCounts.breakfast },
      { meal: 'lunch', count: mealCounts.lunch },
      { meal: 'dinner', count: mealCounts.dinner },
      { meal: 'snack', count: mealCounts.snack },
    ],
    suggestions,
  };
}
