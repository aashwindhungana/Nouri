CREATE TABLE nutrients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  symbol TEXT,
  unit TEXT NOT NULL
);

CREATE TABLE food_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT,
  dataset TEXT,
  version TEXT,
  retrieved_at TEXT
);

CREATE TABLE foods (
  id TEXT PRIMARY KEY,
  source_id TEXT REFERENCES food_sources(id),
  external_id TEXT,
  name TEXT NOT NULL,
  normalized_name TEXT,
  category TEXT,
  is_branded INTEGER DEFAULT 0,
  raw_food_id TEXT,
  edible_portion_of TEXT,
  serving_basis TEXT NOT NULL,
  serving_size REAL,
  data_quality TEXT NOT NULL,
  notes TEXT
);

CREATE TABLE food_nutrient_values (
  food_id TEXT REFERENCES foods(id),
  nutrient_id TEXT REFERENCES nutrients(id),
  amount REAL NOT NULL,
  PRIMARY KEY (food_id, nutrient_id)
);

CREATE TABLE food_aliases (
  alias TEXT NOT NULL,
  canonical_food_id TEXT REFERENCES foods(id),
  PRIMARY KEY (alias, canonical_food_id)
);

CREATE TABLE recipes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source TEXT,
  servings REAL NOT NULL,
  data_quality TEXT NOT NULL
);

CREATE TABLE recipe_ingredients (
  recipe_id TEXT REFERENCES recipes(id),
  food_id TEXT,
  amount REAL,
  unit TEXT,
  note TEXT
);

CREATE TABLE food_log_entries (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  meal TEXT,
  food_id TEXT REFERENCES foods(id),
  amount REAL,
  unit TEXT,
  note TEXT
);

CREATE TABLE user_preferences (
  key TEXT PRIMARY KEY,
  value TEXT
);

-- Seed: baseline Nepali/South Asian staple foods.
-- No nutrient values are recorded; they remain unknown (data_quality = 'partial').
INSERT INTO food_sources (id, name, url, dataset, version, retrieved_at)
VALUES ('src-local', 'Nouri local', NULL, NULL, NULL, NULL);

INSERT INTO foods (id, source_id, name, normalized_name, category, is_branded, serving_basis, serving_size, data_quality, notes) VALUES
  ('food-rice', 'src-local', 'Rice', 'rice', 'grain', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-dal', 'src-local', 'Dal (red lentil)', 'dal', 'legume', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-roti', 'src-local', 'Roti', 'roti', 'grain', 0, 'per_serving', 1, 'partial', 'No nutrient data recorded'),
  ('food-egg', 'src-local', 'Egg', 'egg', 'protein', 0, 'per_serving', 1, 'partial', 'No nutrient data recorded');

INSERT INTO food_aliases (alias, canonical_food_id) VALUES
  ('bhat', 'food-rice'),
  ('daal', 'food-dal'),
  ('chapati', 'food-roti');

CREATE TABLE schema_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT INTO schema_meta (key, value) VALUES ('schema_version', '1');
