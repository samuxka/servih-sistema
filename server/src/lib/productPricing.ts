import type { Prisma } from '@prisma/client';

type Adjustment = { name: string; mode: 'FIXED' | 'PERCENT'; value: number };

export const productDetails = {
  id: true, name: true, description: true, price: true, stock: true,
  category: true, sku: true, imageUrl: true, images: true, active: true,
  createdAt: true, updatedAt: true
} satisfies Prisma.ProductSelect;

const isValidValue = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 2_147_483_647;

export function calculateProductPricing(input: unknown) {
  if (!input || typeof input !== 'object' || !('purchaseCostCents' in input) || !('adjustments' in input)
    || !isValidValue(input.purchaseCostCents) || !Array.isArray(input.adjustments)) return null;

  const purchaseCostCents = input.purchaseCostCents;
  const adjustments: Adjustment[] = [];
  let total = purchaseCostCents;
  for (const entry of input.adjustments) {
    if (!entry || typeof entry.name !== 'string' || (entry.mode !== 'FIXED' && entry.mode !== 'PERCENT')
      || !isValidValue(entry.value)) return null;
    const name = entry.name.trim();
    if (!name || name.length > 100) return null;
    total += entry.mode === 'FIXED' ? entry.value : Math.round(purchaseCostCents * entry.value / 10_000);
    if (!isValidValue(total)) return null;
    adjustments.push({ name, mode: entry.mode, value: entry.value });
  }
  return { pricing: { purchaseCostCents, adjustments }, price: total / 100 };
}
