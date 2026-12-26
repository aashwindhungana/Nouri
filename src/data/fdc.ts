const KEY_STORAGE = 'nouri:fdc-api-key';

export function getApiKey(): string | null {
  try {
    const key = localStorage.getItem(KEY_STORAGE);
    return key && key.trim() ? key.trim() : null;
  } catch {
    return null;
  }
}

export function setApiKey(key: string): void {
  try {
    if (key.trim()) {
      localStorage.setItem(KEY_STORAGE, key.trim());
    } else {
      localStorage.removeItem(KEY_STORAGE);
    }
  } catch {
    /* storage unavailable (e.g. private mode); the key simply is not kept */
  }
}

export function clearSavedApiKey(): void {
  setApiKey('');
}

export type ApiKeyTestResult = { ok: true } | { ok: false; message: string };

/**
 * Validate a candidate key with a real USDA request.
 * The key is never included in the returned message.
 */
export async function validateApiKey(apiKey: string): Promise<ApiKeyTestResult> {
  const key = apiKey.trim();
  if (!key) {
    return { ok: false, message: 'Enter an API key first.' };
  }
  try {
    const url =
      `https://api.nal.usda.gov/fdc/v1/foods/search?query=rice&pageSize=1&dataType=Foundation` +
      `&api_key=${encodeURIComponent(key)}`;
    const res = await fetch(url);
    if (res.ok) return { ok: true };
    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: `USDA rejected this key (HTTP ${res.status}). Check that you copied the full key, then try again.` };
    }
    if (res.status === 429) {
      return { ok: false, message: 'USDA rate limit reached (HTTP 429). Wait a moment and try again.' };
    }
    return { ok: false, message: `USDA request failed (HTTP ${res.status}). Please try again.` };
  } catch {
    return { ok: false, message: 'Could not reach USDA FoodData Central. Check your internet connection and try again.' };
  }
}

/** Test a key and save it only if USDA accepts it. */
export async function testAndSaveApiKey(apiKey: string): Promise<ApiKeyTestResult> {
  const result = await validateApiKey(apiKey);
  if (result.ok) {
    setApiKey(apiKey);
  }
  return result;
}

export interface FdcSearchResult {
  fdcId: number;
  name: string;
}

export async function searchFoodsOnline(query: string, apiKey: string): Promise<FdcSearchResult[]> {
  const url =
    `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(query)}` +
    `&dataType=Foundation&api_key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`USDA FoodData Central API error: ${res.status}`);
  }
  const json = await res.json();
  const foods = json.foods ?? [];
  return foods.map((f: any) => ({
    fdcId: f.fdcId,
    name: f.description ?? f.name ?? '',
  }));
}

export interface FdcNutrient {
  id: string; // FDC nutrient id, e.g. "1003"
  name: string;
  unit: string;
  amount: number | null;
}

export interface FdcFood {
  fdcId: number;
  name: string;
  dataType: string;
  servings: number;
  servingSize: number | null;
  servingUnit: string | null;
  nutrients: FdcNutrient[];
}

/**
 * Parse a raw FDC food response into an FdcFood.
 * The parser accepts the documented field names and a few common
 * aliases, so slightly different API versions do not break imports.
 */
export function parseFdcFood(raw: any): FdcFood {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid FDC food response');
  }
  const name: string = raw.name ?? raw.description ?? '';
  const dataType: string = raw.dataType ?? '';
  const servings: number = typeof raw.servings === 'number' && raw.servings > 0 ? raw.servings : 1;
  const servingSize: number | null =
    typeof raw.servingSize === 'number' ? raw.servingSize : null;
  const servingUnit: string | null = typeof raw.servingUnit === 'string' ? raw.servingUnit : null;

  const nutrients: FdcNutrient[] = [];
  const rawList = Array.isArray(raw.nutrients) ? raw.nutrients : [];
  for (const rawN of rawList) {
    // Accept both a flat nutrient object and a wrapped {nutrient: {...}} object.
    const n = rawN && typeof rawN === 'object' ? (rawN.nutrient ?? rawN) : null;
    if (!n) continue;
    const id = n.id ?? n.fdcId;
    if (id === null || id === undefined) continue;
    const amount = n.amount;
    nutrients.push({
      id: String(id),
      name: n.name ?? '',
      unit: n.unit ?? '',
      amount: typeof amount === 'number' && Number.isFinite(amount) ? amount : null,
    });
  }

  return { fdcId: raw.fdcId, name, dataType, servings, servingSize, servingUnit, nutrients };
}

export async function fetchFoodById(fdcId: number, apiKey: string): Promise<FdcFood> {
  const url = `https://api.nal.usda.gov/fdc/v1/foods/${fdcId}?api_key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`USDA FoodData Central API error: ${res.status}`);
  }
  const json = await res.json();
  return parseFdcFood(json);
}

/** Lowercase, trim, collapse internal whitespace for matching keys. */
export function normalizeName(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}
