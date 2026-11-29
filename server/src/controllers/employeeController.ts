import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';

export const employeeController = {
  async list(req: Request, res: Response): Promise<void> {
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

  async getById(req: Request, res: Response): Promise<void> {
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
          active: true,
          createdAt: true,
          sales: {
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

      const employee = await prisma.user.findUnique({ where: { id } });
      if (!employee) {
        res.status(404).json({ error: 'Funcionário não encontrado' });
        return;
      }

      const dataToUpdate: any = {};
      if (name) dataToUpdate.name = name;
      if (phone !== undefined) dataToUpdate.phone = phone;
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
      const salesCount = await prisma.sale.count({ where: { employeeId: id } });
      if (salesCount > 0) {
        // Se possui vendas, em vez de deletar fisicamente, desativa para manter integridade
        await prisma.user.update({
          where: { id },
          data: { active: false }
        });
        res.json({ message: 'Funcionário desativado com sucesso (vendas associadas preservadas)' });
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
