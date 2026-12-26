import React, { useState } from 'react';
import { useDb } from '../db/useDb';
import { all, run } from '../db/database';
import { toGrams } from '../utils/units';
import { nutrientTotalsForEntries, dailyNutrientTotals } from '../domain/nutrition';

const MASS_UNITS = new Set(['g', 'kg', 'oz', 'lb']);

export default function LogView() {
  const db = useDb();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [meal, setMeal] = useState('lunch');
  const [foodId, setFoodId] = useState('');
  const [amount, setAmount] = useState('1');
  const [unit, setUnit] = useState('g');
  const [note, setNote] = useState('');

  if (!db) {
    return <p className="muted">Loading database…</p>;
  }

  const foods = all(db, `SELECT id, name FROM foods ORDER BY name;`);
  const rows = all(db, `SELECT l.date, l.meal, f.name AS food, l.amount, l.unit
    FROM food_log_entries l
    LEFT JOIN foods f ON f.id = l.food_id
    ORDER BY l.date DESC, l.id DESC;`);

  // Convert the entered amount to grams when the unit is a mass unit.
  let grams: number | null = null;
  if (foodId && Number.isFinite(Number(amount)) && Number(amount) > 0) {
    if (MASS_UNITS.has(unit)) {
      grams = toGrams(Number(amount), unit);
    } else {
      grams = null;
    }
  }

  // Nutrient totals for the currently selected food + amount (in grams).
  const entryTotals = nutrientTotalsForEntries(db, foodId ? [{ food_id: foodId, amount: grams ?? 0 }] : []);
  const totalCount = Object.keys(entryTotals).length;

  // Nutrient totals for the selected date.
  const dayTotals = dailyNutrientTotals(db, date);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodId || isNaN(Number(amount)) || Number(amount) <= 0) return;
    // Store mass-unit entries in grams for consistent calculations.
    const storedAmount = MASS_UNITS.has(unit) ? (grams ?? Number(amount)) : Number(amount);
    const storedUnit = MASS_UNITS.has(unit) ? 'g' : unit;
    run(db, `INSERT INTO food_log_entries (id, date, meal, food_id, amount, unit, note)
      VALUES ('log-' || lower(hex(randomblob(4))), ?, ?, ?, ?, ?, ?)`,
      [date, meal, foodId, storedAmount, storedUnit, note || null]);
    setAmount('1');
    setNote('');
  };

  return (
    <div>
      <h1>Log food</h1>
      <div className="card">
        <h2>Add entry</h2>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="log-food">Food</label>
            <select id="log-food" value={foodId} onChange={(e) => setFoodId(e.target.value)}>
              <option value="">Select a food…</option>
              {foods.map((f: any) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="log-date">Date</label>
            <input id="log-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="log-meal">Meal</label>
            <select id="log-meal" value={meal} onChange={(e) => setMeal(e.target.value)}>
              <option value="breakfast">breakfast</option>
              <option value="lunch">lunch</option>
              <option value="dinner">dinner</option>
              <option value="snack">snack</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="log-amount">Amount</label>
            <input id="log-amount" type="number" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="log-unit">Unit</label>
            <select id="log-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="g">g</option>
              <option value="kg">kg</option>
              <option value="oz">oz</option>
              <option value="lb">lb</option>
              <option value="piece">piece</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="log-note">Note</label>
            <input id="log-note" type="text" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <button className="button primary" type="submit">Save entry</button>
        </form>
      </div>
      {foodId && totalCount > 0 && (
        <div className="card">
          <h2>Nutrient totals for this entry (known values only)</h2>
          <p className="muted">{totalCount} nutrient(s) with recorded data; missing values are unknown.</p>
          <table className="table">
            <thead><tr><th>Nutrient</th><th>Amount</th></tr></thead>
            <tbody>
              {Object.entries(entryTotals).map(([nid, amount]) => (
                <tr key={nid}><td>{nid}</td><td>{amount}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {Object.keys(dayTotals).length > 0 && (
        <div className="card">
          <h2>Day totals for {date} (known values only)</h2>
          <table className="table">
            <thead><tr><th>Nutrient</th><th>Total</th></tr></thead>
            <tbody>
              {Object.entries(dayTotals).map(([nid, amount]) => (
                <tr key={nid}><td>{nid}</td><td>{amount}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="card">
        <h2>Entries</h2>
        {rows.length === 0 ? (
          <p className="muted">No entries yet.</p>
        ) : (
          <table className="table">
            <thead><tr><th>Date</th><th>Meal</th><th>Food</th><th>Amount</th><th>Unit</th></tr></thead>
            <tbody>
              {rows.map((r: any) => (
                <tr key={r.date + '|' + (r.meal ?? '') + '|' + (r.food ?? '')}>
                  <td>{r.date}</td>
                  <td>{r.meal ?? '-'}</td>
                  <td>{r.food ?? '-'}</td>
                  <td>{r.amount ?? '-'}</td>
                  <td>{r.unit ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
