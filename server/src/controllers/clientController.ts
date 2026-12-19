import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { productDetails } from '../lib/productPricing';
import type { AuthenticatedRequest } from '../middlewares/auth';
import { clientVisibility } from '../lib/clientVisibility';

async function validReferrer(referrer: unknown, user: AuthenticatedRequest['user'], clientId?: string) {
  if (referrer == null) return true;
  if (typeof referrer !== 'string' || referrer === clientId || !/^[a-f\d]{24}$/i.test(referrer)) return false;
  return Boolean(await prisma.client.findFirst({
    where: { id: referrer, ...clientVisibility(user) }, select: { id: true }
  }));
}

export const clientController = {
  async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { search } = req.query;

      const searchStr = search && String(search).trim() !== '' && String(search) !== 'undefined' ? String(search).trim() : null;

      const where: any = { ...clientVisibility(req.user) };
      if (searchStr) {
        where.OR = [
          { name: { contains: searchStr, mode: 'insensitive' } },
          { email: { contains: searchStr, mode: 'insensitive' } },
          { phone: { contains: searchStr, mode: 'insensitive' } },
          { document: { contains: searchStr, mode: 'insensitive' } }
        ];
      }

      const clients = await prisma.client.findMany({
        where,
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: { sales: true }
          }
        }
      });

      res.json(clients);
    } catch (error) {
      console.error('Erro ao listar clientes:', error);
      res.status(500).json({ error: 'Erro ao listar clientes' });
    }
  },

  async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const client = await prisma.client.findFirst({
        where: { id, ...clientVisibility(req.user) },
        include: {
          sales: {
            ...(req.user?.role === 'ADMIN' ? {} : { where: { employeeId: req.user?.id } }),
            orderBy: { createdAt: 'desc' },
            include: {
              employee: { select: { name: true } },
              items: { include: { product: { select: productDetails } } }
            }
          }
        }
      });

      if (!client) {
        res.status(404).json({ error: 'Cliente não encontrado' });
        return;
      }

      const referrals = await prisma.client.findMany({
        where: { referredById: id, ...clientVisibility(req.user) },
        select: { id: true, name: true, createdAt: true },
        orderBy: { createdAt: 'desc' }
      });
      res.json({ ...client, referrals });
    } catch (error) {
      console.error('Erro ao buscar cliente:', error);
      res.status(500).json({ error: 'Erro ao buscar cliente' });
    }
  },

  async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { name, email, phone, document, address, city, state, notes, referredById } = req.body;

      if (!name || name.trim().length === 0) {
        res.status(400).json({ error: 'Nome do cliente é obrigatório' });
        return;
      }

      if (!await validReferrer(referredById, req.user)) {
        res.status(400).json({ error: 'Selecione um cliente válido como indicador' });
        return;
      }

      const client = await prisma.client.create({
        data: {
          name: name.trim(),
          createdById: req.user?.id,
          referredById,
          email: email ? email.trim() : null,
          phone: phone ? phone.trim() : null,
          document: document ? document.trim() : null,
          address: address || null,
          city: city || null,
          state: state || null,
          notes: notes || null
        }
      });

      res.status(201).json(client);
    } catch (error) {
      console.error('Erro ao criar cliente:', error);
      res.status(500).json({ error: 'Erro ao criar cliente' });
    }
  },

  async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { name, email, phone, document, address, city, state, notes, referredById } = req.body;

      const client = await prisma.client.findFirst({ where: { id, ...clientVisibility(req.user) } });
      if (!client) {
        res.status(404).json({ error: 'Cliente não encontrado' });
        return;
      }

      if (!await validReferrer(referredById, req.user, id)) {
        res.status(400).json({ error: 'Selecione outro cliente como indicador' });
        return;
      }

      const updated = await prisma.client.update({
        where: { id },
        data: {
          name: name !== undefined ? name.trim() : client.name,
          referredById,
          email: email !== undefined ? (email ? email.trim() : null) : client.email,
          phone: phone !== undefined ? (phone ? phone.trim() : null) : client.phone,
          document: document !== undefined ? (document ? document.trim() : null) : client.document,
          address: address !== undefined ? address : client.address,
          city: city !== undefined ? city : client.city,
          state: state !== undefined ? state : client.state,
          notes: notes !== undefined ? notes : client.notes
        }
      });

      res.json(updated);
    } catch (error) {
      console.error('Erro ao atualizar cliente:', error);
      res.status(500).json({ error: 'Erro ao atualizar cliente' });
    }
  },

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const salesCount = await prisma.sale.count({ where: { clientId: id } });
      if (salesCount > 0) {
        res.status(400).json({
          error: 'Não é possível excluir cliente que já possui vendas registradas'
        });
        return;
      }

      if (await prisma.client.count({ where: { referredById: id } })) {
        res.status(400).json({ error: 'Este cliente possui indicações registradas' });
        return;
      }
      await prisma.client.delete({ where: { id } });
      res.json({ message: 'Cliente removido com sucesso' });
    } catch (error) {
      console.error('Erro ao excluir cliente:', error);
      res.status(500).json({ error: 'Erro ao excluir cliente' });
    }
  }
};
