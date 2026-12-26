import { useDb } from '../db/useDb';
import { all } from '../db/database';
import { downloadDatabaseJson, downloadFoodLogCsv, exportDatabaseBackup } from '../domain/export';

export default function Dashboard() {
  const db = useDb();

  if (!db) {
    return <p className="muted">Loading database…</p>;
  }

  const counts = all(db, `SELECT
    (SELECT COUNT(*) FROM foods) AS foods,
    (SELECT COUNT(*) FROM recipes) AS recipes,
    (SELECT COUNT(*) FROM food_log_entries) AS logs,
    (SELECT COUNT(*) FROM nutrients) AS nutrients;`);

  let dbSize = 0;
  try {
    dbSize = db.export().length;
  } catch {
    dbSize = 0;
  }

  return (
    <div>
      <h1>Dashboard</h1>
      <div className="card">
        <h2>Database status</h2>
        <p className="muted">
          Local SQLite database (sql.js) persisted to IndexedDB. Size: {dbSize} bytes.
        </p>
      </div>
      <div className="card">
        <h2>Counts</h2>
        <table className="table">
          <thead>
            <tr><th>Foods</th><th>Recipes</th><th>Log entries</th><th>Nutrients</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>{counts[0]?.foods ?? 0}</td>
              <td>{counts[0]?.recipes ?? 0}</td>
              <td>{counts[0]?.logs ?? 0}</td>
              <td>{counts[0]?.nutrients ?? 0}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="card">
        <h2>Export / backup</h2>
        <p className="muted">
          Download the full database as JSON, export the food log as CSV, or download a SQLite backup file.
        </p>
        <button className="button" onClick={() => downloadDatabaseJson(db)}>Export JSON (full database)</button>
        <button className="button" onClick={() => downloadFoodLogCsv(db)}>Export CSV (food log)</button>
        <button className="button" onClick={() => exportDatabaseBackup(db)}>Download SQLite backup</button>
      </div>
      <div className="card">
        <h2>Recent log entries</h2>
        {(() => {
          const rows = all(db, `SELECT l.date, l.meal, f.name AS food
            FROM food_log_entries l
            LEFT JOIN foods f ON f.id = l.food_id
            ORDER BY l.date DESC, l.id DESC
            LIMIT 5;`);
          if (rows.length === 0) {
            return <p className="muted">No food logged yet.</p>;
          }
          return (
            <table className="table">
              <thead><tr><th>Date</th><th>Meal</th><th>Food</th></tr></thead>
              <tbody>
                {rows.map((r: any) => (
                  <tr key={r.date + '|' + (r.meal ?? '') + '|' + (r.food ?? '')}>
                    <td>{r.date}</td><td>{r.meal ?? '-'}</td><td>{r.food ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
        })()}
      </div>
    </div>
  );
}
