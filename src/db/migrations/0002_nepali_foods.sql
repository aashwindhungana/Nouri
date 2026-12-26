-- Stage 3 seed: Nepali and South Asian staple foods.
-- No nutrient values are recorded for these entries; they are marked
-- 'partial' / unknown. Verified values arrive later via USDA FDC import.

INSERT OR IGNORE INTO food_sources (id, name, url, dataset, version, retrieved_at)
VALUES ('src-local', 'Nouri local', NULL, NULL, NULL, NULL);

INSERT OR IGNORE INTO foods (id, source_id, name, normalized_name, category, is_branded, serving_basis, serving_size, data_quality, notes) VALUES
  ('food-gundruk', 'src-local', 'Gundruk', 'gundruk', 'vegetable', 0, 'per_100g', 100, 'partial', 'Fermented leafy greens; no nutrient data recorded'),
  ('food-momo', 'src-local', 'Momo (dumpling)', 'momo', 'protein', 0, 'per_serving', 1, 'partial', 'No nutrient data recorded'),
  ('food-ghee', 'src-local', 'Ghee', 'ghee', 'fat', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-milk', 'src-local', 'Milk', 'milk', 'dairy', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-curd', 'src-local', 'Curd', 'curd', 'dairy', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-paneer', 'src-local', 'Paneer', 'paneer', 'dairy', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-tomato', 'src-local', 'Tomato', 'tomato', 'vegetable', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-spinach', 'src-local', 'Spinach', 'spinach', 'vegetable', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-cumin', 'src-local', 'Cumin (spice)', 'cumin', 'spice', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded');

INSERT OR IGNORE INTO food_aliases (alias, canonical_food_id) VALUES
  ('bhat', 'food-rice'),
  ('daal', 'food-dal'),
  ('chapati', 'food-roti');
