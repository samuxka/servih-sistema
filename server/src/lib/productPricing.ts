import type { Prisma } from '@prisma/client';

type Adjustment = { name: string; mode: 'FIXED' | 'PERCENT'; value: number; direction?: 'ADD' | 'DISCOUNT'; defaultKey?: string; overridden?: boolean };

export const productDetails = {
  id: true, name: true, description: true, price: true, stock: true,
  category: true, sku: true, imageUrl: true, images: true, instagramUrl: true, active: true, hidePrice: true,
  createdAt: true, updatedAt: true
} satisfies Prisma.ProductSelect;

export const isValidValue = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 2_147_483_647;

export function calculateProductPricing(input: unknown, validateTotal = true) {
  if (!input || typeof input !== 'object' || !('purchaseCostCents' in input) || !('adjustments' in input)
    || !isValidValue(input.purchaseCostCents) || !Array.isArray(input.adjustments)) return null;

  const purchaseCostCents = input.purchaseCostCents;
  const rbt12Cents = 'rbt12Cents' in input ? input.rbt12Cents : undefined;
  if (rbt12Cents !== undefined && !isValidValue(rbt12Cents)) return null;
  const rbt12Overridden = 'rbt12Overridden' in input && input.rbt12Overridden === true;
  const adjustments: Adjustment[] = [];
  let total = purchaseCostCents;
  const excludedDefaults = 'excludedDefaults' in input && Array.isArray(input.excludedDefaults)
    ? [...new Set(input.excludedDefaults.filter((key): key is string => typeof key === 'string'))] : [];
  const keys = new Set<string>();
  for (const entry of input.adjustments) {
    if (!entry || typeof entry.name !== 'string' || (entry.mode !== 'FIXED' && entry.mode !== 'PERCENT')
      || !isValidValue(entry.value)) return null;
    const name = entry.name.trim();
    if (!name || name.length > 100) return null;
    const direction = entry.direction ?? 'ADD';
    const defaultKey = entry.defaultKey;
    if ((direction !== 'ADD' && direction !== 'DISCOUNT')
      || (defaultKey !== undefined && (typeof defaultKey !== 'string' || keys.has(defaultKey)))) return null;
    if (defaultKey) keys.add(defaultKey);
    const delta = entry.mode === 'FIXED' ? entry.value : Math.round(purchaseCostCents * entry.value / 10_000);
    total += direction === 'DISCOUNT' ? -delta : delta;
    adjustments.push({ name, mode: entry.mode, value: entry.value, direction,
      ...(defaultKey ? { defaultKey, overridden: entry.overridden === true } : {}) });
  }
  if (validateTotal && !isValidValue(total)) return null;
  return { pricing: { purchaseCostCents, adjustments, excludedDefaults,
    ...(rbt12Cents === undefined ? {} : { rbt12Cents, rbt12Overridden }) }, price: total / 100 };
}

export function applyProductDefaults(pricing: NonNullable<ReturnType<typeof calculateProductPricing>>['pricing'], defaults: Adjustment[], rbt12Cents: number) {
  const individual = pricing.adjustments.filter((entry) => !entry.defaultKey || entry.overridden);
  const normalize = (name: string) => name.split('·')[0].normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
  const names = new Set(individual.map((entry) => normalize(entry.name)));
  const keys = new Set([...pricing.excludedDefaults, ...individual.flatMap((entry) => entry.defaultKey ? [entry.defaultKey] : [])]);
  return calculateProductPricing({
    ...pricing,
    rbt12Cents: pricing.rbt12Overridden ? pricing.rbt12Cents : rbt12Cents,
    adjustments: [...individual, ...defaults.filter((entry) => !keys.has(entry.defaultKey!) && !names.has(normalize(entry.name)))]
  });
}
