import { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import type { AuthenticatedRequest } from '../middlewares/auth';
import { clientVisibility } from '../lib/clientVisibility';

function normalizeCpf(value: unknown) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !/^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(value.trim())) return false;
  return value.replace(/\D/g, '');
}

function normalizeAddress(value: unknown) {
  if (value === undefined || value === null) return value;
  if (typeof value !== 'string' || value.trim().length > 300) return false;
  return value.trim() || null;
}

function commissionSales(sellerId: string): Prisma.SaleWhereInput {
  return {
    status: 'COMPLETED',
    OR: [
      { affiliateSellerId: sellerId },
      {
        employeeId: sellerId,
        OR: [{ affiliateSellerId: null }, { affiliateSellerId: { isSet: false } }]
      }
    ]
  };
}

function commissionAmounts(totalCents: number, cardFees: number, commissionBps: number | null) {
  const commissionBaseCents = Math.max(0, totalCents - cardFees);
  return {
    commissionBps, commissionBaseCents,
    commissionCents: commissionBps == null ? null : Math.round(commissionBaseCents * commissionBps / 10_000)
  };
}

export const employeeController = {
  async getMyMonthlyCommission(req: AuthenticatedRequest, res: Response): Promise<void> {
    const employeeId = req.user?.id;
    if (!employeeId) {
      res.status(401).json({ error: 'Funcionário não identificado' });
      return;
    }

    try {
      const now = new Date();
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
      const [employee, sales] = await Promise.all([
        prisma.user.findUnique({ where: { id: employeeId }, select: { commissionBps: true, active: true } }),
        prisma.sale.aggregate({
          where: { ...commissionSales(employeeId), createdAt: { gte: start, lt: end } },
          _sum: { totalAmount: true, cardFeeCents: true },
          _count: true
        })
      ]);
      if (!employee?.active) {
        res.status(403).json({ error: 'Funcionário sem acesso ao financeiro' });
        return;
      }

      const totalCents = Math.round((sales._sum.totalAmount ?? 0) * 100);
      res.json({
        month: start.toISOString().slice(0, 7),
        salesCount: sales._count,
        ...commissionAmounts(totalCents, sales._sum.cardFeeCents ?? 0, employee.commissionBps)
      });
    } catch (error) {
      console.error('Erro ao carregar comissão do mês:', error);
      res.status(500).json({ error: 'Não foi possível carregar a comissão do mês' });
    }
  },

  async getReport(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const employee = await prisma.user.findUnique({ where: { id }, select: { commissionBps: true } });
      if (!employee) {
        res.status(404).json({ error: 'Funcionário não encontrado' });
        return;
      }
      const [sales, clients] = await Promise.all([
        prisma.sale.groupBy({
          by: ['paymentMethod'],
          where: commissionSales(id),
          _sum: { totalAmount: true, cardFeeCents: true }
        }),
        prisma.client.count({ where: { createdById: id } })
      ]);
      const payments = { cash: 0, card: 0, pix: 0, other: 0 };
      let cardFees = 0;
      for (const sale of sales) {
        const cents = Math.round((sale._sum.totalAmount ?? 0) * 100);
        const method = sale.paymentMethod;
        if (method === 'DINHEIRO') payments.cash += cents;
        else if (method === 'CARTAO_CREDITO' || method === 'CARTAO_DEBITO') payments.card += cents;
        else if (method === 'PIX') payments.pix += cents;
        else payments.other += cents;
        cardFees += sale._sum.cardFeeCents ?? 0;
      }
      const totalCents = payments.cash + payments.card + payments.pix + payments.other;
      res.json({
        totalCents, payments, clients, ...commissionAmounts(totalCents, cardFees, employee.commissionBps)
      });
    } catch (error) {
      console.error('Erro ao carregar relatório do funcionário:', error);
      res.status(500).json({ error: 'Não foi possível carregar o relatório' });
    }
  },

  async updateCommission(req: Request, res: Response): Promise<void> {
    const { commissionBps } = req.body ?? {};
    if (commissionBps !== null && (!Number.isInteger(commissionBps) || commissionBps < 0 || commissionBps > 10_000)) {
      res.status(400).json({ error: 'Informe uma comissão de 0% a 100% ou deixe o campo em branco' });
      return;
    }
    try {
      const result = await prisma.user.updateMany({ where: { id: req.params.id }, data: { commissionBps } });
      if (!result.count) {
        res.status(404).json({ error: 'Funcionário não encontrado' });
        return;
      }
      res.json({ commissionBps });
    } catch (error) {
      console.error('Erro ao atualizar comissão:', error);
      res.status(500).json({ error: 'Não foi possível salvar a comissão' });
    }
  },

  async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { search, role } = req.query;

      const searchStr = search && String(search).trim() !== '' && String(search) !== 'undefined' ? String(search).trim() : null;
      const roleStr = role && String(role).trim() !== '' && String(role) !== 'undefined' ? String(role).trim() : null;

      const where: any = {};
      if (searchStr) {
        where.OR = [
          { name: { contains: searchStr, mode: 'insensitive' } },
          { email: { contains: searchStr, mode: 'insensitive' } }
        ];
      }
      if (roleStr) {
        where.role = roleStr;
      }

      const employees = await prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          cpf: req.user?.role === 'ADMIN',
          address: req.user?.role === 'ADMIN',
          active: true,
          createdAt: true,
          _count: {
            select: { sales: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      res.json(employees);
    } catch (error) {
      console.error('Erro ao listar funcionários:', error);
      res.status(500).json({ error: 'Erro ao listar funcionários' });
    }
  },

  async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const employee = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          address: req.user?.role === 'ADMIN',
          active: true,
          createdAt: true,
          sales: {
            ...(req.user?.role === 'ADMIN' ? {} : { where: { employeeId: req.user?.id, client: { is: clientVisibility(req.user) } } }),
            take: 5,
            orderBy: { createdAt: 'desc' },
            include: { client: true }
          }
        }
      });

      if (!employee) {
        res.status(404).json({ error: 'Funcionário não encontrado' });
        return;
      }

      res.json(employee);
    } catch (error) {
      console.error('Erro ao buscar funcionário:', error);
      res.status(500).json({ error: 'Erro ao buscar funcionário' });
    }
  },

  async create(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, password, role, phone, active } = req.body;
      const cpf = normalizeCpf(req.body.cpf);
      const address = normalizeAddress(req.body.address);
      if (address === false) {
        res.status(400).json({ error: 'Informe uma morada com até 300 caracteres' });
        return;
      }
      if (cpf === false) {
        res.status(400).json({ error: 'Informe um CPF com 11 dígitos' });
        return;
      }

      if (!name || !email || !password) {
        res.status(400).json({ error: 'Nome, e-mail e senha são obrigatórios' });
        return;
      }

      const existingUser = await prisma.user.findUnique({
        where: { email: email.toLowerCase().trim() }
      });

      if (existingUser) {
        res.status(400).json({ error: 'Já existe um funcionário com este e-mail' });
        return;
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const newEmployee = await prisma.user.create({
        data: {
          name,
          email: email.toLowerCase().trim(),
          password: hashedPassword,
          role: role || 'EMPLOYEE',
          phone: phone || null,
          cpf,
          address,
          active: active !== undefined ? Boolean(active) : true
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          active: true,
          createdAt: true
        }
      });

      res.status(201).json(newEmployee);
    } catch (error) {
      console.error('Erro ao criar funcionário:', error);
      res.status(500).json({ error: 'Erro ao criar funcionário' });
    }
  },

  async update(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { name, email, password, role, phone, active } = req.body;
      const cpf = normalizeCpf(req.body.cpf);
      const address = normalizeAddress(req.body.address);
      if (address === false) {
        res.status(400).json({ error: 'Informe uma morada com até 300 caracteres' });
        return;
      }
      if (cpf === false) {
        res.status(400).json({ error: 'Informe um CPF com 11 dígitos' });
        return;
      }

      const employee = await prisma.user.findUnique({ where: { id } });
      if (!employee) {
        res.status(404).json({ error: 'Funcionário não encontrado' });
        return;
      }

      const dataToUpdate: any = {};
      if (name) dataToUpdate.name = name;
      if (phone !== undefined) dataToUpdate.phone = phone;
      if (cpf !== undefined) dataToUpdate.cpf = cpf;
      if (address !== undefined) dataToUpdate.address = address;
      if (role) dataToUpdate.role = role;
      if (active !== undefined) dataToUpdate.active = Boolean(active);

      if (email && email.toLowerCase().trim() !== employee.email) {
        const emailCheck = await prisma.user.findUnique({
          where: { email: email.toLowerCase().trim() }
        });
        if (emailCheck) {
          res.status(400).json({ error: 'E-mail já está em uso por outro funcionário' });
          return;
        }
        dataToUpdate.email = email.toLowerCase().trim();
      }

      if (password && password.trim().length > 0) {
        dataToUpdate.password = await bcrypt.hash(password, 10);
      }

      const updated = await prisma.user.update({
        where: { id },
        data: dataToUpdate,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          phone: true,
          active: true,
          createdAt: true,
          updatedAt: true
        }
      });

      res.json(updated);
    } catch (error) {
      console.error('Erro ao atualizar funcionário:', error);
      res.status(500).json({ error: 'Erro ao atualizar funcionário' });
    }
  },

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      // Verifica se o funcionário possui vendas
      const [salesCount, contactsCount] = await Promise.all([
        prisma.sale.count({ where: { OR: [{ employeeId: id }, { affiliateSellerId: id }] } }),
        prisma.affiliateContact.count({ where: { sellerId: id } })
      ]);
      if (salesCount > 0 || contactsCount > 0) {
        // Se possui vendas, em vez de deletar fisicamente, desativa para manter integridade
        await prisma.user.update({
          where: { id },
          data: { active: false }
        });
        res.json({ message: 'Funcionário desativado com sucesso. Vendas e indicações foram preservadas.' });
        return;
      }

      await prisma.user.delete({ where: { id } });
      res.json({ message: 'Funcionário removido com sucesso' });
    } catch (error) {
      console.error('Erro ao remover funcionário:', error);
      res.status(500).json({ error: 'Erro ao remover funcionário' });
    }
  }
};
