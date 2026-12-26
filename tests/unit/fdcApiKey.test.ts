import { describe, it, expect, vi, beforeEach } from 'vitest';
import { validateApiKey, testAndSaveApiKey, getApiKey, clearSavedApiKey } from '../../src/data/fdc';

const KEY = 'secret-test-key-12345';

function stubStorage() {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  return store;
}

beforeEach(() => {
  stubStorage();
  vi.restoreAllMocks();
});

describe('validateApiKey', () => {
  it('accepts a key USDA approves', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200 })));
    const result = await validateApiKey(KEY);
    expect(result.ok).toBe(true);
  });

  it('rejects a key USDA refuses (403) without leaking the key', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403 })));
    const result = await validateApiKey(KEY);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toContain('403');
      expect(result.message).not.toContain(KEY);
    }
  });

  it('reports rate limiting (429)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 429 })));
    const result = await validateApiKey(KEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('429');
  });

  it('reports network failures without leaking the key', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down'); }));
    const result = await validateApiKey(KEY);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).not.toContain(KEY);
  });

  it('requires a non-empty key', async () => {
    const result = await validateApiKey('   ');
    expect(result.ok).toBe(false);
  });
});

describe('testAndSaveApiKey', () => {
  it('saves the key only after USDA accepts it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200 })));
    const result = await testAndSaveApiKey(KEY);
    expect(result.ok).toBe(true);
    expect(getApiKey()).toBe(KEY);
  });

  it('does not save a rejected key', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403 })));
    const result = await testAndSaveApiKey(KEY);
    expect(result.ok).toBe(false);
    expect(getApiKey()).toBeNull();
  });

  it('clearSavedApiKey removes the stored key', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200 })));
    await testAndSaveApiKey(KEY);
    expect(getApiKey()).toBe(KEY);
    clearSavedApiKey();
    expect(getApiKey()).toBeNull();
  });
});
