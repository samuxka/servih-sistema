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

export const saleController = {
  // Criar nova venda (usado pelo App Mobile e Web)
  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const employeeId = req.user?.id;
      if (!employeeId) {
        res.status(401).json({ error: 'Funcionário não identificado' });
        return;
      }

      const {
        clientId,
        newClient, // Opcional: { name, phone, email, document }
        items,     // [{ productId, quantity }]
        paymentMethod,
        expectedTotalCents,
        notes
      } = req.body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'A venda deve conter pelo menos um produto' });
        return;
      }

      // 1. Pré-busca de todos os produtos envolvidos FORA da transação (reduz latência de rede no Atlas)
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
      const existingProducts = await prisma.product.findMany({
        where: { id: { in: productIds } }
      });
      const productMap = new Map(existingProducts.map((p) => [p.id, p]));

      // 2. Validações preliminares antes de iniciar a transação
      let calculatedTotal = 0;
      const saleItemsToCreate: {
        productId: string;
        quantity: number;
        unitPrice: number;
        subtotal: number;
      }[] = [];

      for (const item of normalizedItems) {
        const product = productMap.get(item.productId);
        if (!product) {
          res.status(400).json({ error: `Produto com ID ${item.productId} não encontrado` });
          return;
        }
        if (!product.active) {
          res.status(400).json({ error: `O produto "${product.name}" está inativo` });
          return;
        }
        const quantity = item.quantity;
        if (quantity <= 0) {
          res.status(400).json({ error: `Quantidade inválida para o produto "${product.name}"` });
          return;
        }
        if (product.stock < quantity) {
          res.status(400).json({
            error: `Estoque insuficiente para "${product.name}". Disponível: ${product.stock}, Solicitado: ${quantity}`
          });
          return;
        }

        const unitPrice = product.price;
        const subtotal = Number((unitPrice * quantity).toFixed(2));
        calculatedTotal += subtotal;

        saleItemsToCreate.push({
          productId: product.id,
          quantity,
          unitPrice,
          subtotal
        });
      }
      const subtotalCents = Math.round(calculatedTotal * 100);
      const cardFeeCents = isCardPayment(paymentMethod) ? calculateCardFee(subtotalCents, await getCardFee()) : 0;
      const totalCents = subtotalCents + cardFeeCents;
      if (cardFeeCents > 2_147_483_647) {
        res.status(400).json({ error: 'A taxa de cartão excede o valor permitido' });
        return;
      }
      if (isCardPayment(paymentMethod) && expectedTotalCents !== undefined && expectedTotalCents !== totalCents) {
        res.status(409).json({ error: 'O total no cartão mudou. Confira o novo valor e confirme novamente.' });
        return;
      }

      // 3. Transação atômica rápida com timeout estendido para conexões remotas (ex: MongoDB Atlas)
      const result = await retryTransaction(() => prisma.$transaction(
        async (tx) => {
          let finalClientId = clientId;

          if (finalClientId) {
            const client = await tx.client.findFirst({
              where: { id: finalClientId, ...clientVisibility(req.user) },
              select: { id: true }
            });
            if (!client) throw new Error('Cliente não encontrado ou sem acesso');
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
            throw new Error('Cliente não selecionado ou dados do novo cliente incompletos');
          }

          for (const item of saleItemsToCreate) {
            const result = await tx.product.updateMany({
              where: { id: item.productId, active: true, stock: { gte: item.quantity } },
              data: { stock: { decrement: item.quantity } }
            });
            if (result.count !== 1) throw new Error('Estoque insuficiente ou produto indisponível');
          }

          const counterId = '000000000000000000000002';
          const existingCounter = await tx.counter.findUnique({ where: { id: counterId } });
          const lastSale = existingCounter ? null : await tx.sale.findFirst({
            orderBy: { saleNumber: 'desc' }, select: { saleNumber: true }
          });
          const counter = await tx.counter.upsert({
            where: { id: counterId },
            create: { id: counterId, value: (lastSale?.saleNumber ?? 0) + 1 },
            update: { value: { increment: 1 } }
          });
          const saleNumber = counter.value;
          const createdAt = new Date();
          const payment = {
            totalAmount: totalCents / 100,
            paymentMethod: paymentMethod || 'PIX',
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

      res.status(201).json(result);
    } catch (error: any) {
      console.error('Erro ao registrar venda:', error);
      res.status(400).json({ error: error.message || 'Erro ao registrar venda' });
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

      const sale = await prisma.sale.findUnique({
        where: { id }
      });

      if (!sale) {
        res.status(404).json({ error: 'Venda não encontrada' });
        return;
      }

      if (sale.status === 'COMPLETED') {
        res.status(400).json({ error: 'O pagamento desta venda já foi confirmado anteriormente' });
        return;
      }

      const updatedAt = new Date();
      const updated = await prisma.sale.update({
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

      res.json(updated);
    } catch (error: any) {
      console.error('Erro ao confirmar pagamento:', error);
      res.status(500).json({ error: error.message || 'Erro ao confirmar pagamento' });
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
