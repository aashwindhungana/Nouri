import { useEffect, useState } from 'react';
import { getDb } from './connection';

export function useDb(): any | null {
  const [db, setDb] = useState<any>(null);
  useEffect(() => {
    let cancelled = false;
    getDb()
      .then((d) => {
        if (!cancelled) setDb(d);
      })
      .catch(() => {
        /* handled by App-level init error */
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return db;
}
