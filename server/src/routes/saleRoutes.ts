import { Router } from 'express';
import { saleController } from '../controllers/saleController';
import { authMiddleware, requireAdmin } from '../middlewares/auth';

export const saleRoutes = Router();

saleRoutes.use(authMiddleware);

saleRoutes.post('/', saleController.create);
saleRoutes.get('/', saleController.list);
saleRoutes.get('/dashboard-stats', requireAdmin, saleController.getDashboardStats);
saleRoutes.get('/finance', requireAdmin, saleController.getFinance);
saleRoutes.get('/:id', saleController.getById);
saleRoutes.patch('/:id/confirm-payment', requireAdmin, saleController.confirmPayment);
