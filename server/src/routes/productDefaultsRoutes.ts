import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { getProductDefaults, settingsId } from '../lib/financeSettings';
import { applyProductDefaults, calculateProductPricing, isValidValue } from '../lib/productPricing';
import { authMiddleware, requireAdmin } from '../middlewares/auth';

export const productDefaultsRoutes = Router();
productDefaultsRoutes.use(authMiddleware, requireAdmin);

productDefaultsRoutes.get('/', async (_req, res) => {
  try {
    res.json(await getProductDefaults());
  } catch (error) {
    console.error('Erro ao carregar padrões de preço:', error);
    res.status(500).json({ error: 'Não foi possível carregar os padrões de preço' });
  }
});

productDefaultsRoutes.put('/', async (req, res) => {
  const { rbt12Cents, adjustments } = req.body ?? {};
  const validated = calculateProductPricing({ purchaseCostCents: 0, adjustments }, false);
  if (!isValidValue(rbt12Cents) || !validated
    || validated.pricing.adjustments.length > 50
    || validated.pricing.adjustments.some((entry) => !entry.defaultKey || entry.overridden ||
      (entry.defaultKey === 'simples' && (entry.mode !== 'PERCENT' || entry.direction !== 'ADD')))) {
    res.status(400).json({ error: 'Confira os dados dos padrões de preço' });
    return;
  }
  const productDefaults = { rbt12Cents, adjustments: validated.pricing.adjustments };
  try {
    const result = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({ select: { id: true, name: true, pricing: true } });
      let updated = 0;
      for (const product of products) {
        const existing = calculateProductPricing(product.pricing);
        if (!existing) continue;
        const next = applyProductDefaults(existing.pricing, productDefaults.adjustments, rbt12Cents);
        if (!next) throw new RangeError(`O preço calculado de “${product.name}” é inválido. Confira os descontos e acréscimos.`);
        await tx.product.update({ where: { id: product.id }, data: next });
        updated++;
      }
      await tx.financeSettings.upsert({
        where: { id: settingsId },
        create: { id: settingsId, cardFeeMode: 'NONE', cardFeeValue: 0, productDefaults },
        update: { productDefaults }
      });
      return { updated, skipped: products.length - updated };
    }, { timeout: 60_000 });
    res.json({ ...productDefaults, ...result });
  } catch (error) {
    if (error instanceof RangeError) {
      res.status(400).json({ error: error.message });
      return;
    }
    console.error('Erro ao aplicar padrões de preço:', error);
    res.status(500).json({ error: 'Não foi possível aplicar os padrões de preço' });
  }
});
