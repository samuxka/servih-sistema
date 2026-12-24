import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { AuthenticatedRequest } from '../middlewares/auth';
import { getJwtSecret } from '../lib/jwtSecret';

export const authController = {
  async setupStatus(req: Request, res: Response): Promise<void> {
    try {
      const usersCount = await prisma.user.count();
      res.json({
        needsSetup: usersCount === 0,
        usersCount
      });
    } catch (error) {
      console.error('Erro ao verificar setup:', error);
      res.status(500).json({ error: 'Erro ao verificar status do sistema' });
    }
  },

  async registerAdmin(req: Request, res: Response): Promise<void> {
    try {
      const usersCount = await prisma.user.count();
      if (usersCount > 0) {
        res.status(403).json({ error: 'O sistema já possui usuários cadastrados. Faça login.' });
        return;
      }

      const { name, email, password, phone } = req.body;
      if (!name || !email || !password) {
        res.status(400).json({ error: 'Nome, e-mail e senha são obrigatórios' });
        return;
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await prisma.user.create({
        data: {
          name: name.trim(),
          email: email.toLowerCase().trim(),
          password: hashedPassword,
          role: 'ADMIN',
          phone: phone ? phone.trim() : null,
          active: true
        }
      });

      const secret = getJwtSecret();
      const token = jwt.sign(
        {
          id: user.id,
          email: user.email,
          role: user.role,
          name: user.name
        },
        secret,
        { expiresIn: '7d' }
      );

      res.status(201).json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone
        }
      });
    } catch (error) {
      console.error('Erro ao cadastrar administrador inicial:', error);
      res.status(500).json({ error: 'Erro ao cadastrar administrador' });
    }
  },

  async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password, portal } = req.body ?? {};

      if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
        res.status(400).json({ error: 'E-mail e senha são obrigatórios' });
        return;
      }

      const user = await prisma.user.findUnique({
        where: { email: email.toLowerCase().trim() }
      });

      if (!user) {
        res.status(401).json({ error: 'Credenciais inválidas' });
        return;
      }

      if (!user.active) {
        res.status(403).json({ error: 'Usuário desativado pelo administrador' });
        return;
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);

      if (!isPasswordValid) {
        res.status(401).json({ error: 'Credenciais inválidas' });
        return;
      }

      if (portal !== undefined && portal !== 'admin' && portal !== 'seller') {
        res.status(400).json({ error: 'Área de acesso inválida' });
        return;
      }

      if ((portal === 'admin' && user.role !== 'ADMIN') || (portal === 'seller' && user.role !== 'EMPLOYEE')) {
        res.status(403).json({ error: portal === 'admin'
          ? 'Use a Área do Vendedor para entrar com esta conta.'
          : 'Use o painel administrativo para entrar com esta conta.' });
        return;
      }

      const secret = getJwtSecret();
      const token = jwt.sign(
        {
          id: user.id,
          email: user.email,
          role: user.role,
          name: user.name
        },
        secret,
        { expiresIn: '7d' }
      );

      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone
        }
      });
    } catch (error) {
      console.error('Erro no login:', error);
      res.status(500).json({ error: 'Erro interno ao processar login' });
    }
  },

  async me(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Não autenticado' });
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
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

      if (!user) {
        res.status(404).json({ error: 'Usuário não encontrado' });
        return;
      }

      res.json(user);
    } catch (error) {
      console.error('Erro ao buscar dados do usuário:', error);
      res.status(500).json({ error: 'Erro interno' });
    }
  }
};
