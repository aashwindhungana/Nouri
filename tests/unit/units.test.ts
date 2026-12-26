import { describe, it, expect } from 'vitest';
import { toGrams } from '../../src/utils/units';

describe('toGrams', () => {
  it('converts grams', () => {
    expect(toGrams(500, 'g')).toBe(500);
  });
  it('converts kilograms to grams', () => {
    expect(toGrams(2, 'kg')).toBe(2000);
  });
  it('converts ounces to grams', () => {
    expect(toGrams(1, 'oz')).toBeCloseTo(28.3495, 3);
  });
  it('returns null for non-mass units', () => {
    expect(toGrams(1, 'piece')).toBeNull();
  });
});
