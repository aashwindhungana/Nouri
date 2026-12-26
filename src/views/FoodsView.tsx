import React, { useState } from 'react';
import { useDb } from '../db/useDb';
import { all } from '../db/database';
import { getApiKey } from '../data/fdc';
import { importFoodsFromSearch } from '../data/fdcImport';
import { dataQualityLabel } from '../utils/labels';

export default function FoodsView() {
  const db = useDb();
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [, setTick] = useState(0);

  if (!db) {
    return <p className="muted">Loading database…</p>;
  }

  const rows = all(db, `SELECT id, name, category, data_quality, normalized_name
    FROM foods
    ORDER BY name;`);

  // Alias map for search/duplicate resolution.
  const aliasRows = all(db, `SELECT alias, canonical_food_id FROM food_aliases;`);
  const aliasToId = new Map(aliasRows.map((r: any) => [r.alias, r.canonical_food_id]));

  const q = query.trim().toLowerCase();
  const filtered = q
    ? rows.filter((r: any) =>
        String(r.name).toLowerCase().includes(q) ||
        String(r.category ?? '').toLowerCase().includes(q) ||
        String(r.normalized_name ?? '').includes(q) ||
        aliasToId.has(q))
    : rows;

  const doSearchOnline = async () => {
    const key = getApiKey();
    if (!key) {
      setMessage('Open the Settings tab to add your USDA FoodData Central API key first.');
      return;
    }
    setMessage('Searching USDA…');
    try {
      const result = await importFoodsFromSearch(query.trim() || 'rice', db, key);
      setMessage(`Imported ${result.imported} food(s) from USDA FoodData Central (${result.skipped} skipped).`);
      setTick((t) => t + 1); // refresh the food list
    } catch (e) {
      const raw = e instanceof Error ? e.message : String(e);
      setMessage(`Search failed: ${raw.replace(/api_key=[^&\s]+/gi, 'api_key=***')}`);
    }
  };

  return (
    <div>
      <h1>Foods</h1>
      <div className="field" style={{ maxWidth: 320 }}>
        <label htmlFor="food-search">Search foods</label>
        <input id="food-search" type="search" placeholder="Filter by name or category…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <button className="button" onClick={doSearchOnline}>
        Search USDA FoodData Central
      </button>
      {message ? <p className="muted">{message}</p> : null}
      {filtered.length === 0 ? (
        <p className="muted">No foods found.</p>
      ) : (
        <table className="table">
          <thead>
            <tr><th>Name</th><th>Category</th><th>Data quality</th></tr>
          </thead>
          <tbody>
            {filtered.map((r: any) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{r.category ?? '-'}</td>
                <td>{dataQualityLabel(r.data_quality)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
