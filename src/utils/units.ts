export type MassUnit = 'g' | 'kg' | 'oz' | 'lb';

export const GRAMS_PER: Record<string, number> = {
  g: 1,
  kg: 1000,
  oz: 28.349523125,
  lb: 453.59237,
};

export function toGrams(amount: number, unit: string): number | null {
  const factor = GRAMS_PER[unit];
  if (factor === undefined) return null;
  return amount * factor;
}
