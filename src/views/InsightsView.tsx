import { useDb } from '../db/useDb';
import { all } from '../db/database';
import { analyzeVariety } from '../domain/variety';

export default function InsightsView() {
  const db = useDb();

  if (!db) {
    return <p className="muted">Loading database…</p>;
  }

  const analysis = analyzeVariety(db);

  return (
    <div>
      <h1>Insights</h1>
      <div className="card">
        <h2>Dietary variety</h2>
        <p className="muted">
          {analysis.distinctFoods} distinct foods logged; {analysis.totalEntries} total entries; {analysis.distinctDays} day(s) with entries.
        </p>
        <p className="muted">Logged categories: {analysis.loggedCategories.length > 0 ? analysis.loggedCategories.join(', ') : 'none'}</p>
      </div>
      <div className="card">
        <h2>Meal breakdown</h2>
        <table className="table">
          <thead>
            <tr><th>Meal</th><th>Entries</th></tr>
          </thead>
          <tbody>
            {analysis.meals.map((m) => (
              <tr key={m.meal}><td>{m.meal}</td><td>{m.count}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h2>Suggestions</h2>
        {analysis.suggestions.length === 0 ? (
          <p className="muted">No suggestions.</p>
        ) : (
          <ul>
            {analysis.suggestions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
