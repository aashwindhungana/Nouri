import { all } from '../db/database';

function download(filename: string, content: BlobPart, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportDatabaseJson(db: any): string {
  const foods = all(db, 'SELECT * FROM foods ORDER BY id');
  const recipes = all(db, 'SELECT * FROM recipes ORDER BY id');
  const logEntries = all(db, 'SELECT * FROM food_log_entries ORDER BY date, id');
  return JSON.stringify(
    { exportedAt: new Date().toISOString(), foods, recipes, logEntries },
    null,
    2
  );
}

export function exportFoodLogCsv(db: any): string {
  const rows = all(db, `SELECT date, meal, COALESCE((SELECT name FROM foods WHERE id = food_id), '') AS food,
    amount, unit, note FROM food_log_entries ORDER BY date, id`);
  const esc = (v: any) => {
    if (v == null) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = ['date,meal,food,amount,unit,note'];
  for (const r of rows) {
    lines.push([r.date, r.meal ?? '', r.food, r.amount ?? '', r.unit ?? '', r.note ?? ''].map(esc).join(','));
  }
  return lines.join('\n');
}

export function downloadDatabaseJson(db: any): void {
  download('nouri-export.json', exportDatabaseJson(db), 'application/json');
}

export function downloadFoodLogCsv(db: any): void {
  download('nouri-food-log.csv', exportFoodLogCsv(db), 'text/csv');
}

export function exportDatabaseBackup(db: any): void {
  const bytes = db.export();
  const blob = new Blob([bytes as any], { type: 'application/x-sqlite3' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'nouri-backup.sqlite';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
