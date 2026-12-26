import React, { useEffect, useState } from 'react';
import { initDatabase } from './db/database';
import Dashboard from './views/Dashboard';
import FoodsView from './views/FoodsView';
import LogView from './views/LogView';
import RecipesView from './views/RecipesView';
import InsightsView from './views/InsightsView';
import SettingsView from './views/SettingsView';

type View = 'dashboard' | 'foods' | 'log' | 'recipes' | 'insights' | 'settings';

const NAV: Array<{ id: View; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'foods', label: 'Foods' },
  { id: 'log', label: 'Log' },
  { id: 'recipes', label: 'Recipes' },
  { id: 'insights', label: 'Insights' },
  { id: 'settings', label: 'Settings' },
];

export default function App() {
  const [view, setView] = useState<View>('dashboard');
  const [ready, setReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    initDatabase()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch((e: unknown) => {
        if (!cancelled) setDbError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (dbError) {
    return (
      <div className="container">
        <h1>Nouri</h1>
        <p className="muted">Database failed to initialize: {dbError}</p>
      </div>
    );
  }

  return (
    <>
      <header className="header">
        <div className="header-inner">
          <a className="brand" href="#" onClick={(e) => e.preventDefault()}>
            Nouri
          </a>
          <nav className="nav" aria-label="Main navigation">
            {NAV.map((item) => (
              <button
                key={item.id}
                className={view === item.id ? 'active' : ''}
                onClick={() => setView(item.id)}
                aria-current={view === item.id ? 'page' : undefined}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="container">
        {!ready ? <p className="muted">Loading…</p> : null}
        {ready ? (
          view === 'dashboard' ? <Dashboard /> :
          view === 'foods' ? <FoodsView /> :
          view === 'log' ? <LogView /> :
          view === 'recipes' ? <RecipesView /> :
          view === 'settings' ? <SettingsView /> :
          <InsightsView />
        ) : null}
      </main>
    </>
  );
}
