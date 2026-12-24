import { Router } from 'express';
import { saleController } from '../controllers/saleController';
import { authMiddleware, requireAdmin } from '../middlewares/auth';

export const saleRoutes = Router();

saleRoutes.use(authMiddleware);

saleRoutes.post('/', saleController.save);
saleRoutes.get('/', saleController.list);
saleRoutes.get('/dashboard-stats', requireAdmin, saleController.getDashboardStats);
saleRoutes.get('/latest-number', requireAdmin, saleController.latestNumber);
saleRoutes.get('/finance', requireAdmin, saleController.getFinance);
saleRoutes.get('/me/daily-summary', saleController.getMyDailySummary);
saleRoutes.get('/:id', saleController.getById);
saleRoutes.patch('/:id/confirm-payment', requireAdmin, saleController.confirmPayment);
saleRoutes.put('/:id', saleController.save);
saleRoutes.delete('/:id', saleController.remove);
