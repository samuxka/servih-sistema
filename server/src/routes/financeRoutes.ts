import { Prisma } from '@prisma/client';
import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma';
import { authMiddleware, requireAdmin } from '../middlewares/auth';

export const financeRoutes = Router();
financeRoutes.use(authMiddleware, requireAdmin);

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function transactionData(body: Request['body']) {
  const { description, direction, amountCents, date, category, taxCents, taxRateBps, paymentStatus, dueDate } = body ?? {};
  const name = typeof description === 'string' ? description.trim() : '';
  const categoryName = typeof category === 'string' ? category.trim() : '';
  if (!name || name.length > 200 || (direction !== 'INCOME' && direction !== 'EXPENSE')
    || !Number.isInteger(amountCents) || amountCents <= 0 || amountCents > 2_147_483_647
    || (category != null && typeof category !== 'string') || categoryName.length > 60
    || (taxCents != null && (!Number.isInteger(taxCents) || taxCents < 0 || taxCents > 2_147_483_647))
    || (taxRateBps != null && (!Number.isInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 2_147_483_647))
    || (direction !== 'EXPENSE' && (taxCents > 0 || taxRateBps != null))
    || (paymentStatus !== undefined && paymentStatus !== 'PAID' && paymentStatus !== 'PENDING')
    || (direction !== 'EXPENSE' && paymentStatus === 'PENDING')
    || (dueDate != null && !isCalendarDate(dueDate))
    || (paymentStatus === 'PENDING' && !dueDate)
    || !isCalendarDate(date)) {
    return null;
  }
  const calculatedTax = taxRateBps == null ? taxCents : Math.round(amountCents * taxRateBps / 10_000);
  if (calculatedTax > 2_147_483_647) return null;

  return {
    description: name, direction, amountCents, date,
    category: category === undefined ? undefined : categoryName || null,
    taxCents: direction === 'EXPENSE' ? calculatedTax : null,
    taxRateBps: direction === 'EXPENSE' ? (taxRateBps ?? null) : null,
    paymentStatus: direction === 'EXPENSE' ? paymentStatus : null,
    dueDate: direction === 'EXPENSE' ? dueDate : null
  };
}

function handleError(res: Response, error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    res.status(404).json({ error: 'Lançamento não encontrado' });
    return;
  }
  console.error('Erro em lançamento financeiro:', error);
  res.status(500).json({ error: 'Não foi possível concluir a operação financeira' });
}

financeRoutes.param('id', (req, res, next, id: string) => {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    res.status(400).json({ error: 'ID de lançamento inválido' });
    return;
  }
  next();
});

financeRoutes.get('/', async (req, res) => {
  const { start, end } = req.query;
  if (!isCalendarDate(start) || !isCalendarDate(end) || start > end) {
    res.status(400).json({ error: 'Selecione um período válido' });
    return;
  }
  try {
    res.json(await prisma.financeTransaction.findMany({
      where: {
        OR: [
          { date: { gte: start, lte: end } },
          { paymentStatus: 'PENDING', dueDate: { gte: start, lte: end } }
        ]
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }]
    }));
  } catch (error) {
    handleError(res, error);
  }
});

financeRoutes.get('/categories', async (_req, res) => {
  try {
    const groups = await prisma.financeTransaction.groupBy({
      by: ['category'],
      where: { category: { not: null } }
    });
    const categories = new Map<string, string>();
    for (const { category } of groups) {
      if (category?.trim()) categories.set(category.toLocaleLowerCase('pt-BR'), category);
    }
    res.json([...categories.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')));
  } catch (error) {
    handleError(res, error);
  }
});

financeRoutes.post('/', async (req, res) => {
  const data = transactionData(req.body);
  if (!data) {
    res.status(400).json({ error: 'Confira a descrição, o tipo, o valor, o imposto e a data' });
    return;
  }
  try {
    res.status(201).json(await prisma.financeTransaction.create({ data }));
  } catch (error) {
    handleError(res, error);
  }
});

financeRoutes.put('/:id', async (req, res) => {
  const data = transactionData(req.body);
  if (!data) {
    res.status(400).json({ error: 'Confira a descrição, o tipo, o valor, o imposto e a data' });
    return;
  }
  try {
    res.json(await prisma.financeTransaction.update({ where: { id: req.params.id }, data }));
  } catch (error) {
    handleError(res, error);
  }
});

financeRoutes.delete('/:id', async (req, res) => {
  try {
    await prisma.financeTransaction.delete({ where: { id: req.params.id } });
    res.sendStatus(204);
  } catch (error) {
    handleError(res, error);
  }
});
