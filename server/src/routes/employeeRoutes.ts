import { Router } from 'express';
import { employeeController } from '../controllers/employeeController';
import { authMiddleware, requireAdmin, type AuthenticatedRequest } from '../middlewares/auth';

import { prisma } from '../lib/prisma';

export const employeeRoutes = Router();

employeeRoutes.use(authMiddleware);

employeeRoutes.post('/presence', async (req: AuthenticatedRequest, res) => {
  if (req.user?.role !== 'EMPLOYEE') {
    res.sendStatus(204);
    return;
  }
  try {
    await prisma.user.updateMany({
      where: { id: req.user.id, active: true, role: 'EMPLOYEE' },
      data: { lastSeenAt: new Date() }
    });
    res.sendStatus(204);
  } catch (error) {
    console.error('Erro ao registrar presença:', error);
    res.status(500).json({ error: 'Não foi possível registrar a presença' });
  }
});

employeeRoutes.get('/online', requireAdmin, async (_req, res) => {
  try {
    const sellers = await prisma.user.findMany({
      where: { role: 'EMPLOYEE', active: true, lastSeenAt: { gte: new Date(Date.now() - 90_000) } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' }
    });
    res.json(sellers);
  } catch (error) {
    console.error('Erro ao consultar presença:', error);
    res.status(500).json({ error: 'Não foi possível verificar os vendedores online' });
  }
});

employeeRoutes.get('/', requireAdmin, employeeController.list);
employeeRoutes.get('/me/commission', employeeController.getMyMonthlyCommission);
employeeRoutes.get('/:id/report', requireAdmin, employeeController.getReport);
employeeRoutes.put('/:id/commission', requireAdmin, employeeController.updateCommission);
employeeRoutes.get('/:id', requireAdmin, employeeController.getById);
employeeRoutes.post('/', requireAdmin, employeeController.create);
employeeRoutes.put('/:id', requireAdmin, employeeController.update);
employeeRoutes.delete('/:id', requireAdmin, employeeController.delete);
