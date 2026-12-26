-- Stage 5 seed: additional Nepali/South Asian staples.
-- No nutrient values are recorded; they remain unknown (data_quality = 'partial').
-- Verified values arrive later via USDA FoodData Central import.

INSERT OR IGNORE INTO food_sources (id, name, url, dataset, version, retrieved_at)
VALUES ('src-local', 'Nouri local', NULL, NULL, NULL, NULL);

INSERT OR IGNORE INTO foods (id, source_id, name, normalized_name, category, is_branded, serving_basis, serving_size, data_quality, notes) VALUES
  ('food-potato', 'src-local', 'Potato', 'potato', 'vegetable', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-onion', 'src-local', 'Onion', 'onion', 'vegetable', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-garlic', 'src-local', 'Garlic', 'garlic', 'vegetable', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded'),
  ('food-ginger', 'src-local', 'Ginger', 'ginger', 'vegetable', 0, 'per_100g', 100, 'partial', 'No nutrient data recorded');

INSERT OR IGNORE INTO food_aliases (alias, canonical_food_id) VALUES
  ('aloo', 'food-potato');
