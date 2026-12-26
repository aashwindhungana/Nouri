# Nouri — Progress Log

Project root: `C:\Users\admin\Nouri` (the configured project directory `E:\Project Nouri` is read-only in this environment).

## Stage 1 — Foundation (complete)
- Vite + React 18 + TypeScript project (`package.json`, `tsconfig.json`, `vite.config.ts`).
- Design tokens (`src/styles/tokens.css`): off-white background, forest green identity, minimal cards/tables/buttons, responsive layout primitives.
- SQLite via sql.js (`sql.js`) with IndexedDB persistence shim (SQLite bytes stored in IndexedDB); schema migrations in `src/db/migrations/0001_schema.sql` (+ `0002_nepali_foods.sql`), with schema-version tracking (`schema_meta`) so existing stores pick up new migrations.
- Views: Dashboard (DB status, counts, recent log entries, export/backup buttons), Foods, Log, Recipes, Insights; header navigation.

## Stage 2 — Core nutrition tracking (complete)
- Food DB with Nepali/South Asian seeds (Rice, Dal, Roti, Egg, Gundruk, Momo, Ghee, Milk, Curd, Paneer, Tomato, Spinach, Cumin), aliases (bhat, daal, chapati), data_quality tracking.
- USDA FoodData Central client (`src/data/fdc.ts`): API key stored in localStorage, online search registers found foods (marked `partial` until nutrient import); full nutrient import deferred (needs API key + nutrient-id mapping).
- Food logging with amount + unit (g/kg/oz/lb/piece), mass units normalized to grams; log entries list; per-entry and per-day nutrient totals computed from recorded values only (missing values never treated as zero).
- Calculation domain: per-gram density from serving basis, scaling by grams (`src/domain/nutrition.ts`), unit conversion tests.

## Stage 3 — Recipes and Nepali foods (complete)
- Recipe domain: create recipe, add ingredients (food, amount, unit, note), automatic nutrient totals (sum of ingredient contributions; per-serving = total / servings); unknown ingredients (missing food, non-mass unit) are skipped and counted as unknown.
- Recipes view: create recipe form, add-ingredient form, per-recipe ingredient table and nutrient totals (recorded values only).
- Nepali/South Asian food catalog seeded (see Stage 1); data quality flags distinguish verified (`complete`) from unrecorded (`partial`)/`unknown`.

## Stage 4 — Nutrition intelligence (complete)
- Variety analysis (`src/domain/variety.ts`): distinct foods, days, logged categories, meal breakdown, additive suggestions for unlogged categories.

## Stage 5 — Finishing (in progress)
- Export/backup on Dashboard: JSON export (full DB), CSV export (food log), SQLite backup download.
- PWA: `public/manifest.webmanifest`, `public/sw.js` (cache-first), service worker registration in production builds; manifest linked in `index.html`.
- Tests: Vitest unit tests for units, nutrition calculation, recipe totals, variety analysis (11 tests, all passing).

## Verification
- `tsc --noEmit`: clean.
- `vitest run`: 4 files / 11 tests passing.
- `vite build`: succeeds; `dist/` contains index.html, manifest.webmanifest, sw.js, wasm asset.
- Manual browser checks: DB init with seeded data, navigation, recipe creation + ingredient add, log entry creation, insights meal breakdown, export buttons present.

## Final completion pass (2026-12-26)
- Git: not a repository (`git status` → fatal: not a git repository). No commits made; nothing deployed.
- Baseline before changes: `tsc --noEmit` OK, 19 tests passing, `vite build` OK.
- USDA Settings (`src/views/SettingsView.tsx`, new Settings tab in `src/App.tsx`): API-key input with Show/Hide, signup link (https://fdc.nal.usda.gov/api-key-signup.html), "Test & Save" performs a real FDC search request and saves only on success (`testAndSaveApiKey` in `src/data/fdc.ts`), Remove saved key, success/error messages, browser-storage security note. Key is never included in messages/exports/source. Foods tab now points to Settings when no key is saved and redacts `api_key=` in error text.
- Bugs fixed:
  1. Persistence: writes via `run()` were never saved to IndexedDB after init (refresh lost logs/recipes). `run()` now schedules a debounced persist (`schedulePersist`, no-op outside browser) plus a `pagehide` flush attempt. Verified in browser: log entry and recipe survive fresh loads/server restart.
  2. Exports: JSON/CSV buttons discarded string results and downloaded nothing (unused `download()` helper). Added `downloadDatabaseJson`/`downloadFoodLogCsv`; verified downloads (JSON 7221 bytes, CSV 60 bytes, SQLite 81920 bytes in test profile).
  3. Fresh-install crash: `0003_nepali_extra.sql` had unquoted `vegetable` literals (`no such column: vegetable`) — quoted them; added `tests/unit/migrations.test.ts` covering `ensureSchema` on a fresh DB + idempotency.
  4. PWA: manifest had no icons → generated 192/512 PNG icons (`public/icons/`) and linked them (manifest + index.html); service worker now network-first for navigations (no stale shell after deploys), cache cleanup on activate, cache `nouri-v2`.
- Food database/calculations untouched (no schema, mapping, or nutrient calculation changes beyond bug fixes above).
- Tests added: `tests/unit/fdcApiKey.test.ts` (8: validation success/403/429/network/empty, key never in messages, save-only-on-success, remove), `tests/unit/export.test.ts` (2), `tests/unit/migrations.test.ts` (2).
- Final results: `tsc --noEmit` clean; `vitest run` 8 files / 31 tests passing; `vite build` succeeds (`dist/` includes manifest, sw.js, icons).
- Browser verification (dev server): dashboard counts, log creation, Insights meal counts, recipe creation, Settings reject-path against real USDA with a fake key (HTTP 403 message, key not saved, `localStorage` null), Show/Hide toggle, Foods no-key guidance, all three exports, manifest/icons/sw.js serve 200.
- NOT verified: saving a real USDA key (no real key available in this environment) — the success path is covered by unit tests with a mocked fetch. User must obtain a free key and use Settings → Test & Save.
- Known limitations: SQLite restore import UI not present (backup download works; restore documented in architecture only); Playwright e2e not set up (no new deps installed); SW registration is production-only by design (dev server does not register it). Icon artwork is a solid forest-green square.
- Dev server during verification: `node node_modules/vite/bin/vite.js --port 5173 --strictPort` at http://localhost:5173 (background; may need restart).
