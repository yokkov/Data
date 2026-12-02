export interface Brand {
  readonly id: string;
  readonly name: string;
  readonly monogram: string;
}

export const BRANDS: readonly Brand[] = [
  { id: 'apple', name: 'Apple', monogram: 'Ap' },
  { id: 'samsung', name: 'Samsung', monogram: 'Sa' },
  { id: 'google', name: 'Google', monogram: 'Go' },
  { id: 'xiaomi', name: 'Xiaomi', monogram: 'Xi' },
];

export const BRAND_IDS = ['apple', 'samsung', 'google', 'xiaomi'] as const;

export function brandById(id: string): Brand {
  const brand = BRANDS.find((b) => b.id === id);
  if (!brand) throw new Error(`Marque inconnue : ${id}`);
  return brand;
}
