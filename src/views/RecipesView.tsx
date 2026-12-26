import React, { useState } from 'react';
import { useDb } from '../db/useDb';
import { all, run } from '../db/database';
import { createRecipe, getRecipes, addRecipeIngredient, getRecipeIngredients, recipeNutrientTotals } from '../domain/recipes';
import { dataQualityLabel } from '../utils/labels';

const MASS_UNITS = new Set(['g', 'kg', 'oz', 'lb']);

export default function RecipesView() {
  const db = useDb();
  const [newName, setNewName] = useState('');
  const [newServings, setNewServings] = useState('1');
  const [ingRecipeId, setIngRecipeId] = useState('');
  const [ingFoodId, setIngFoodId] = useState('');
  const [ingAmount, setIngAmount] = useState('1');
  const [ingUnit, setIngUnit] = useState('g');
  const [ingNote, setIngNote] = useState('');

  if (!db) {
    return <p className="muted">Loading database…</p>;
  }

  const recipes = getRecipes(db);
  const foods = all(db, `SELECT id, name FROM foods ORDER BY name;`);
  const foodNames = new Map(foods.map((f: any) => [f.id, f.name]));

  const submitRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    const servings = Number(newServings);
    if (!newName.trim() || !Number.isFinite(servings) || servings <= 0) return;
    createRecipe(db, newName.trim(), servings);
    setNewName('');
    setNewServings('1');
  };

  const submitIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingRecipeId || !ingFoodId || isNaN(Number(ingAmount)) || Number(ingAmount) <= 0) return;
    addRecipeIngredient(db, ingRecipeId, ingFoodId, Number(ingAmount), ingUnit, ingNote || null);
    setIngAmount('1');
    setIngNote('');
  };

  return (
    <div>
      <h1>Recipes</h1>
      <div className="card">
        <h2>Create recipe</h2>
        <form onSubmit={submitRecipe}>
          <div className="field">
            <label htmlFor="recipe-name">Name</label>
            <input id="recipe-name" type="text" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="recipe-servings">Servings</label>
            <input id="recipe-servings" type="number" min="1" value={newServings} onChange={(e) => setNewServings(e.target.value)} />
          </div>
          <button className="button primary" type="submit">Create recipe</button>
        </form>
      </div>
      <div className="card">
        <h2>Add ingredient</h2>
        <form onSubmit={submitIngredient}>
          <div className="field">
            <label htmlFor="ing-recipe">Recipe</label>
            <select id="ing-recipe" value={ingRecipeId} onChange={(e) => setIngRecipeId(e.target.value)}>
              <option value="">Select a recipe…</option>
              {recipes.map((r: any) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ing-food">Food</label>
            <select id="ing-food" value={ingFoodId} onChange={(e) => setIngFoodId(e.target.value)}>
              <option value="">Select a food…</option>
              {foods.map((f: any) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ing-amount">Amount</label>
            <input id="ing-amount" type="number" min="0" step="any" value={ingAmount} onChange={(e) => setIngAmount(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ing-unit">Unit</label>
            <select id="ing-unit" value={ingUnit} onChange={(e) => setIngUnit(e.target.value)}>
              {Array.from(MASS_UNITS).concat(['piece']).map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ing-note">Note (optional)</label>
            <input id="ing-note" type="text" value={ingNote} onChange={(e) => setIngNote(e.target.value)} />
          </div>
          <button className="button primary" type="submit">Add ingredient</button>
        </form>
      </div>
      {recipes.length === 0 ? (
        <p className="muted">No recipes recorded yet.</p>
      ) : (
        recipes.map((r: any) => {
          const totals = recipeNutrientTotals(db, r);
          const ings = getRecipeIngredients(db, r.id);
          return (
            <div className="card" key={r.id}>
              <h2>{r.name}</h2>
              <p className="muted">Servings: {r.servings} · Data quality: {dataQualityLabel(r.data_quality)}</p>
              {ings.length === 0 ? (
                <p className="muted">No ingredients.</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr><th>Food</th><th>Amount</th><th>Unit</th><th>Note</th></tr>
                  </thead>
                  <tbody>
                    {ings.map((ing: any, i: number) => {
                      const foodName = foodNames.get(ing.food_id) ?? (ing.food_id ? 'unknown food' : 'unknown food');
                      return (
                        <tr key={i}>
                          <td>{foodName}</td>
                          <td>{ing.amount ?? '-'}</td>
                          <td>{ing.unit ?? '-'}</td>
                          <td>{ing.note ?? '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              <h3>Nutrient totals (recorded values only)</h3>
              {Object.keys(totals.totals).length === 0 ? (
                <p className="muted">No nutrient values recorded for these ingredients.</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr><th>Nutrient</th><th>Total (recipe)</th><th>Per serving</th></tr>
                  </thead>
                  <tbody>
                    {Object.keys(totals.totals).map((nid) => (
                      <tr key={nid}>
                        <td>{nid}</td>
                        <td>{totals.totals[nid]}</td>
                        <td>{totals.perServing[nid]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="muted">
                Known ingredients: {totals.knownIngredients}; unknown (skipped): {totals.unknownIngredients}.
              </p>
            </div>
          );
        })
      )}
    </div>
  );
}
