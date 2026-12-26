import type { Prisma } from '@prisma/client';
import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthenticatedRequest } from '../middlewares/auth';
import { calculateCardFee, getCardFee, getProductDefaults, isCardPayment } from '../lib/financeSettings';
import { calculateProductPricing, productDetails } from '../lib/productPricing';
import { clientVisibility } from '../lib/clientVisibility';

async function retryTransaction<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (attempt >= 4 || (code !== 'P2034' && code !== 'P2002')) throw error;
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)));
    }
  }
}

const saleCounterId = '000000000000000000000002';

class SaleError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

function saleScope(user: AuthenticatedRequest['user']): Prisma.SaleWhereInput {
  if (user?.role === 'ADMIN') return {};
  return { employeeId: user?.id, client: { is: clientVisibility(user) } };
}

function saleErrorResponse(res: Response, error: unknown) {
  if (error instanceof SaleError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  console.error('Erro ao alterar venda:', error);
  res.status(500).json({ error: 'Não foi possível concluir a operação com a venda' });
}

export const saleController = {
  // Registrar ou corrigir uma venda.
  async save(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const employeeId = req.user?.id;
      if (!employeeId) {
        res.status(401).json({ error: 'Funcionário não identificado' });
        return;
      }

      const saleId = req.params.id;
      const {
        clientId,
        newClient, // Opcional: { name, phone, email, document }
        items,     // [{ productId, quantity }]
        paymentMethod,
        expectedTotalCents,
        expectedUpdatedAt,
        notes
      } = req.body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'A venda deve conter pelo menos um produto' });
        return;
      }

      if ((saleId && !/^[a-f\d]{24}$/i.test(saleId))
        || (clientId && (typeof clientId !== 'string' || !/^[a-f\d]{24}$/i.test(clientId)))
        || (paymentMethod !== undefined && !['PIX', 'DINHEIRO', 'CARTAO_CREDITO', 'CARTAO_DEBITO'].includes(paymentMethod))) {
        throw new SaleError(400, 'Confira o cliente e a forma de pagamento');
      }
      const quantities = new Map<string, number>();
      for (const item of items) {
        if (!item || typeof item.productId !== 'string' || !/^[a-f\d]{24}$/i.test(item.productId)
          || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
          res.status(400).json({ error: 'Produto ou quantidade inválida' });
          return;
        }
        const quantity = (quantities.get(item.productId) ?? 0) + item.quantity;
        if (quantity > 2_147_483_647) {
          res.status(400).json({ error: 'Quantidade excede o limite permitido' });
          return;
        }
        quantities.set(item.productId, quantity);
      }
      const normalizedItems = [...quantities].map(([productId, quantity]) => ({ productId, quantity }));
      const productIds = normalizedItems.map((item) => item.productId);
      const method = paymentMethod ?? 'PIX';
      const fee = isCardPayment(method) ? await getCardFee() : null;
      const result = await retryTransaction(() => prisma.$transaction(
        async (tx) => {
          const previous = saleId ? await tx.sale.findFirst({
            where: { id: saleId, ...saleScope(req.user), status: { in: ['PENDING_PAYMENT', 'COMPLETED'] } },
            include: { items: true }
          }) : null;
          if (saleId && !previous) throw new SaleError(404, 'Venda não encontrada');
          if (previous && expectedUpdatedAt !== undefined && expectedUpdatedAt !== previous.updatedAt.toISOString()) {
            throw new SaleError(412, 'Esta venda mudou. Volte ao histórico e abra a venda novamente.');
          }

          const oldItems = new Map((previous?.items ?? []).map((item) => [item.productId, item]));
          const oldQuantities = new Map<string, number>();
          for (const item of previous?.items ?? []) {
            oldQuantities.set(item.productId, (oldQuantities.get(item.productId) ?? 0) + item.quantity);
          }

          const products = await tx.product.findMany({ where: { id: { in: productIds } } });
          const productMap = new Map(products.map((product) => [product.id, product]));
          const saleItemsToCreate = normalizedItems.map(({ productId, quantity }) => {
            const product = productMap.get(productId);
            if (!product) throw new SaleError(400, 'Produto não encontrado');
            const unitPrice = oldItems.get(productId)?.unitPrice ?? product.price;
            return { productId, quantity, unitPrice, subtotal: Number((unitPrice * quantity).toFixed(2)) };
          });
          const subtotalCents = saleItemsToCreate.reduce((sum, item) => sum + Math.round(item.subtotal * 100), 0);
          const itemsChanged = oldQuantities.size !== quantities.size ||
            [...quantities].some(([id, quantity]) => oldQuantities.get(id) !== quantity);
          const samePayment = previous && !itemsChanged && previous.paymentMethod === method;
          const cardFeeCents = samePayment ? previous.cardFeeCents ?? 0 : fee ? calculateCardFee(subtotalCents, fee) : 0;
          const totalCents = samePayment ? Math.round(previous.totalAmount * 100) : subtotalCents + cardFeeCents;
          if (cardFeeCents > 2_147_483_647) throw new SaleError(400, 'A taxa de cartão excede o valor permitido');
          if (fee && expectedTotalCents !== undefined && expectedTotalCents !== totalCents) {
            throw new SaleError(409, 'O total no cartão mudou. Confira o novo valor e confirme novamente.');
          }

          let finalClientId = clientId;

          if (finalClientId) {
            const client = await tx.client.findFirst({
              where: { id: finalClientId, ...clientVisibility(req.user) },
              select: { id: true }
            });
            if (!client) throw new SaleError(400, 'Cliente não encontrado ou sem acesso');
          }

          // Se enviou dados para criar cliente na hora
          if (!finalClientId && newClient && newClient.name) {
            const createdClient = await tx.client.create({
              data: {
                name: newClient.name.trim(),
                createdById: employeeId,
                phone: newClient.phone ? newClient.phone.trim() : null,
                email: newClient.email ? newClient.email.trim() : null,
                document: newClient.document ? newClient.document.trim() : null,
                address: newClient.address || null
              }
            });
            finalClientId = createdClient.id;
          }

          if (!finalClientId) {
            throw new SaleError(400, 'Cliente não selecionado ou dados do novo cliente incompletos');
          }

          for (const productId of new Set([...oldQuantities.keys(), ...quantities.keys()])) {
            const delta = (quantities.get(productId) ?? 0) - (oldQuantities.get(productId) ?? 0);
            if (!delta) continue;
            const result = await tx.product.updateMany({
              where: { id: productId, ...(delta > 0 ? { active: true, stock: { gte: delta } } : {}) },
              data: { stock: { increment: -delta } }
            });
            if (result.count !== 1) throw new SaleError(400, 'Estoque insuficiente ou produto indisponível');
          }

          if (previous) {
            const payment = {
              totalAmount: totalCents / 100,
              paymentMethod: method,
              status: samePayment && finalClientId === previous.clientId ? previous.status : 'PENDING_PAYMENT',
              createdAt: previous.createdAt
            };
            if (itemsChanged) await tx.saleItem.deleteMany({ where: { saleId: previous.id } });
            return tx.sale.update({
              where: { id: previous.id },
              data: {
                ...payment, clientId: finalClientId, cardFeeCents, notes: notes || null,
                ...(itemsChanged ? { items: { create: saleItemsToCreate } } : {}),
                financeEntry: { upsert: { create: payment, update: payment } }
              }
            });
          }

          const existingCounter = await tx.counter.findUnique({ where: { id: saleCounterId } });
          const lastSale = existingCounter ? null : await tx.sale.findFirst({
            orderBy: { saleNumber: 'desc' }, select: { saleNumber: true }
          });
          const counter = await tx.counter.upsert({
            where: { id: saleCounterId },
            create: { id: saleCounterId, value: (lastSale?.saleNumber ?? 0) + 1 },
            update: { value: { increment: 1 } }
          });
          const saleNumber = counter.value;
          const createdAt = new Date();
          const payment = {
            totalAmount: totalCents / 100,
            paymentMethod: method,
            status: 'PENDING_PAYMENT',
            createdAt
          };

          // Criar venda com seus itens (inicia como PENDING_PAYMENT aguardando confirmação no painel)
          const sale = await tx.sale.create({
            data: {
              saleNumber,
              ...payment,
              cardFeeCents,
              notes: notes || null,
              employeeId,
              clientId: finalClientId,
              financeEntry: { create: payment },
              items: {
                create: saleItemsToCreate
              }
            },
            include: {
              employee: { select: { id: true, name: true, email: true } },
              client: true,
              items: {
                include: {
                  product: {
                    select: { id: true, name: true, category: true, imageUrl: true }
                  }
                }
              }
            }
          });

          return sale;
        },
        {
          maxWait: 10000, // Tempo máximo aguardando início da transação (10s)
          timeout: 20000, // Timeout para execução interativa no Atlas (20s)
        }
      ));

      res.status(saleId ? 200 : 201).json(result);
    } catch (error) {
      saleErrorResponse(res, error);
    }
  },

  async remove(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      if (!/^[a-f\d]{24}$/i.test(id)) throw new SaleError(404, 'Venda não encontrada');
      await retryTransaction(() => prisma.$transaction(async (tx) => {
        const sale = await tx.sale.findFirst({
          where: { id, ...saleScope(req.user), status: { in: ['PENDING_PAYMENT', 'COMPLETED'] } },
          include: { items: true }
        });
        if (!sale) throw new SaleError(404, 'Venda não encontrada');
        for (const item of sale.items) {
          await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
        }
        await tx.saleItem.deleteMany({ where: { saleId: id } });
        await tx.financeEntry.deleteMany({ where: { saleId: id } });
        if (sale.affiliateContactId) {
          await tx.affiliateContact.updateMany({
            where: { id: sale.affiliateContactId, saleId: id },
            data: { saleId: null }
          });
        }
        await tx.sale.delete({ where: { id } });
      }));
      res.sendStatus(204);
    } catch (error) {
      saleErrorResponse(res, error);
    }
  },

  async getMyDailySummary(req: AuthenticatedRequest, res: Response): Promise<void> {
    const start = new Date(String(req.query.start ?? ''));
    const end = new Date(String(req.query.end ?? ''));
    const duration = end.getTime() - start.getTime();
    if (!(duration > 0 && duration <= 25 * 60 * 60 * 1000)) {
      res.status(400).json({ error: 'Período inválido' });
      return;
    }
    try {
      const sales = await prisma.sale.aggregate({
        where: {
          ...saleScope(req.user), employeeId: req.user?.id,
          status: { in: ['PENDING_PAYMENT', 'COMPLETED'] },
          createdAt: { gte: start, lt: end }
        },
        _count: true, _sum: { totalAmount: true }
      });
      res.json({ count: sales._count, total: sales._sum.totalAmount ?? 0 });
    } catch (error) {
      saleErrorResponse(res, error);
    }
  },

  async latestNumber(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const counter = await prisma.counter.findUnique({ where: { id: saleCounterId } });
      const latest = counter ?? await prisma.sale.findFirst({
        orderBy: { saleNumber: 'desc' }, select: { saleNumber: true }
      });
      res.json({ number: latest && ('value' in latest ? latest.value : latest.saleNumber) || 0 });
    } catch (error) {
      saleErrorResponse(res, error);
    }
  },

  // Listar vendas com detalhes
  async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { employeeId, clientId, startDate, endDate, limit } = req.query;

      const empIdStr = employeeId && String(employeeId) !== 'undefined' && String(employeeId).trim() !== '' ? String(employeeId).trim() : null;
      const cliIdStr = clientId && String(clientId) !== 'undefined' && String(clientId).trim() !== '' ? String(clientId).trim() : null;

      const where: any = req.user?.role === 'ADMIN'
        ? {}
        : { employeeId: req.user?.id, client: { is: clientVisibility(req.user) } };
      if (empIdStr && req.user?.role === 'ADMIN') where.employeeId = empIdStr;
      if (cliIdStr) where.clientId = cliIdStr;

      if (startDate || endDate) {
        where.createdAt = {};
        if (startDate) where.createdAt.gte = new Date(String(startDate));
        if (endDate) where.createdAt.lte = new Date(String(endDate));
      }

      const take = limit ? Number(limit) : 50;

      const sales = await prisma.sale.findMany({
        where,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          employee: { select: { id: true, name: true, email: true } },
          client: { select: { id: true, name: true, phone: true, document: true } },
          items: {
            include: {
              product: { select: { id: true, name: true, category: true } }
            }
          }
        }
      });

      res.json(sales);
    } catch (error) {
      console.error('Erro ao listar vendas:', error);
      res.status(500).json({ error: 'Erro ao listar vendas' });
    }
  },

  // Buscar detalhes de uma venda por ID
  async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const sale = await prisma.sale.findFirst({
        where: {
          id,
          ...(req.user?.role === 'ADMIN' ? {} : { employeeId: req.user?.id }),
          ...(req.user?.role === 'ADMIN' ? {} : { client: { is: clientVisibility(req.user) } })
        },
        include: {
          employee: { select: { id: true, name: true, email: true, phone: true } },
          client: true,
          items: {
            include: {
              product: { select: productDetails }
            }
          }
        }
      });

      if (!sale) {
        res.status(404).json({ error: 'Venda não encontrada' });
        return;
      }

      res.json(sale);
    } catch (error) {
      console.error('Erro ao buscar venda:', error);
      res.status(500).json({ error: 'Erro ao buscar venda' });
    }
  },

  // Confirmar pagamento da venda (conclui o pedido)
  async confirmPayment(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const updated = await retryTransaction(() => prisma.$transaction(async (tx) => {
        const sale = await tx.sale.findUnique({
          where: { id }
        });

        if (!sale) {
          throw new SaleError(404, 'Venda não encontrada');
        }

        if (sale.status !== 'PENDING_PAYMENT') {
          throw new SaleError(409, 'Esta venda não está aguardando confirmação');
        }

        const updatedAt = new Date();
        return tx.sale.update({
          where: { id },
          data: {
            status: 'COMPLETED',
            updatedAt,
            financeEntry: {
              upsert: {
                create: {
                  totalAmount: sale.totalAmount,
                  paymentMethod: sale.paymentMethod,
                  status: 'COMPLETED',
                  createdAt: sale.createdAt,
                  updatedAt
                },
                update: { status: 'COMPLETED', updatedAt }
              }
            }
          },
          include: {
            employee: { select: { id: true, name: true, email: true, phone: true } },
            client: true,
            items: {
              include: {
                product: { select: productDetails }
              }
            }
          }
        });

      }));
      res.json(updated);
    } catch (error) {
      saleErrorResponse(res, error);
    }
  },

  async getFinance(req: AuthenticatedRequest, res: Response): Promise<void> {
    const start = new Date(String(req.query.startDate ?? ''));
    const end = new Date(String(req.query.endDate ?? ''));

    if (!(start < end)) {
      res.status(400).json({ error: 'Selecione um período válido' });
      return;
    }

    try {
      const entries = await prisma.financeEntry.findMany({
        where: { createdAt: { gte: start, lt: end } },
        orderBy: { createdAt: 'desc' },
        select: {
          saleId: true,
          createdAt: true,
          status: true,
          paymentMethod: true,
          totalAmount: true
        }
      });
      const sales = entries.length ? await prisma.sale.findMany({
        where: { id: { in: entries.map(({ saleId }) => saleId) } },
        select: { id: true, saleNumber: true, clientId: true, employeeId: true }
      }) : [];
      const [clients, employees] = sales.length ? await Promise.all([
        prisma.client.findMany({
          where: { id: { in: [...new Set(sales.map(({ clientId }) => clientId))] } },
          select: { id: true, name: true }
        }),
        prisma.user.findMany({
          where: { id: { in: [...new Set(sales.map(({ employeeId }) => employeeId))] } },
          select: { id: true, name: true }
        })
      ]) : [[], []];
      const salesById = new Map(sales.map((sale) => [sale.id, sale]));
      const clientsById = new Map(clients.map(({ id, name }) => [id, name]));
      const employeesById = new Map(employees.map((employee) => [employee.id, employee]));

      res.json(entries.flatMap(({ saleId, ...payment }) => {
        const sale = salesById.get(saleId);
        if (!sale) return [];
        return [{
          id: saleId,
          saleNumber: sale.saleNumber,
          client: { name: clientsById.get(sale.clientId) ?? 'Cliente indisponível' },
          employee: employeesById.get(sale.employeeId) ?? null,
          ...payment
        }];
      }));
    } catch (error) {
      console.error('Erro ao buscar dados financeiros:', error);
      res.status(500).json({ error: 'Erro ao carregar o financeiro' });
    }
  },

  // Estatísticas para o Dashboard Administrativo
  async getDashboardStats(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const now = new Date();
      const today = new Date(now);
      today.setHours(0, 0, 0, 0);

      const months = Array.from({ length: 12 }, (_, index) =>
        new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1)));
      const monthly = new Map(months.map((date) => {
        const month = date.toISOString().slice(0, 7);
        return [month, { month, cents: 0, count: 0 }];
      }));

      const [salesToday, salesTotals, received, recentCompleted, manual, stock, payables, defaults] = await Promise.all([
        prisma.sale.aggregate({
          where: { createdAt: { gte: today } },
          _sum: { totalAmount: true },
          _count: true
        }),
        prisma.sale.aggregate({ _sum: { totalAmount: true }, _count: true }),
        prisma.sale.aggregate({ where: { status: 'COMPLETED' }, _sum: { totalAmount: true } }),
        prisma.sale.findMany({
          where: { status: 'COMPLETED', createdAt: { gte: months[0], lte: now } },
          select: { createdAt: true, totalAmount: true }
        }),
        prisma.financeTransaction.groupBy({
          by: ['direction'],
          where: {
            date: { lte: now.toISOString().slice(0, 10) },
            OR: [{ paymentStatus: 'PAID' }, { paymentStatus: null }, { paymentStatus: { isSet: false } }]
          },
          _sum: { amountCents: true, taxCents: true }
        }),
        prisma.product.findMany({ where: { stock: { gt: 0 } }, select: { stock: true, price: true, pricing: true } }),
        prisma.financeTransaction.aggregate({
          where: { direction: 'EXPENSE', paymentStatus: 'PENDING' },
          _sum: { amountCents: true, taxCents: true }
        }),
        getProductDefaults()
      ]);

      for (const sale of recentCompleted) {
        const bucket = monthly.get(sale.createdAt.toISOString().slice(0, 7));
        if (bucket) {
          bucket.cents += Math.round(sale.totalAmount * 100);
          bucket.count++;
        }
      }

      const manualNet = manual.reduce((total, { direction, _sum }) => {
        if (direction === 'INCOME') return total + (_sum.amountCents ?? 0);
        if (direction === 'EXPENSE') return total - (_sum.amountCents ?? 0) - (_sum.taxCents ?? 0);
        return total;
      }, 0);
      const cashBalance = (Math.round((received._sum.totalAmount ?? 0) * 100) + manualNet) / 100;
      const inventoryValue = stock.reduce((total, product) => total + Math.round(product.price * 100) * product.stock, 0) / 100;
      let inventoryCostCents = 0;
      let inventoryMissingCost = 0;
      const customAdjustments = defaults.adjustments.filter(({ defaultKey }) => defaultKey?.startsWith('custom-'));
      const inventoryAdjustments = customAdjustments.map((entry) => ({ key: entry.defaultKey!, name: entry.name, cents: 0 }));
      for (const product of stock) {
        const pricing = product.pricing;
        const cost = pricing && typeof pricing === 'object' && !Array.isArray(pricing) ? pricing.purchaseCostCents : null;
        if (typeof cost === 'number' && Number.isInteger(cost) && cost >= 0) inventoryCostCents += cost * product.stock;
        else inventoryMissingCost++;
        const composition = calculateProductPricing(pricing)?.pricing;
        if (!composition) continue;
        for (const metric of inventoryAdjustments) {
          const entry = composition.adjustments.find((adjustment) => adjustment.defaultKey === metric.key)
            ?? composition.adjustments.find((adjustment) => !adjustment.defaultKey &&
              adjustment.name.toLocaleLowerCase('pt-BR') === metric.name.toLocaleLowerCase('pt-BR'));
          if (!entry || composition.excludedDefaults.includes(metric.key)) continue;
          const amount = entry.mode === 'FIXED' ? entry.value : Math.round(composition.purchaseCostCents * entry.value / 10_000);
          metric.cents += (entry.direction === 'DISCOUNT' ? -amount : amount) * product.stock;
        }
      }

      const totalEmployees = await prisma.user.count({ where: { active: true } });
      const totalProducts = await prisma.product.count({ where: { active: true } });
      const totalClients = await prisma.client.count();

      // Produtos com estoque baixo (< 5)
      const lowStockProducts = await prisma.product.findMany({
        where: { active: true, stock: { lte: 5 } },
        take: 5,
        orderBy: { stock: 'asc' }
      });

      // Últimas 8 vendas
      const recentSales = await prisma.sale.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: {
          employee: { select: { name: true } },
          client: { select: { name: true } },
          items: {
            include: {
              product: { select: { name: true } }
            }
          }
        }
      });

      res.json({
        summary: {
          revenueToday: Number((salesToday._sum.totalAmount ?? 0).toFixed(2)),
          countSalesToday: salesToday._count,
          totalRevenue: Number((salesTotals._sum.totalAmount ?? 0).toFixed(2)),
          totalSalesCount: salesTotals._count,
          cashBalance,
          inventoryValue,
          inventoryCost: inventoryCostCents / 100,
          inventoryMissingCost,
          inventoryAdjustments,
          payableTotal: ((payables._sum.amountCents ?? 0) + (payables._sum.taxCents ?? 0)) / 100,
          totalEmployees,
          totalProducts,
          totalClients
        },
        monthlySales: [...monthly.values()].map(({ month, cents, count }) => ({ month, amount: cents / 100, count })),
        lowStockProducts,
        recentSales
      });
    } catch (error) {
      console.error('Erro ao buscar estatísticas do dashboard:', error);
      res.status(500).json({ error: 'Erro ao buscar estatísticas do dashboard' });
    }
  }
};
