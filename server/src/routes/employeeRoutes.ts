import { Router } from 'express';
import { employeeController } from '../controllers/employeeController';
import { authMiddleware, requireAdmin } from '../middlewares/auth';

export const employeeRoutes = Router();

employeeRoutes.use(authMiddleware);

employeeRoutes.get('/', employeeController.list);
employeeRoutes.get('/me/commission', employeeController.getMyMonthlyCommission);
employeeRoutes.get('/:id/report', requireAdmin, employeeController.getReport);
employeeRoutes.put('/:id/commission', requireAdmin, employeeController.updateCommission);
employeeRoutes.get('/:id', employeeController.getById);
employeeRoutes.post('/', requireAdmin, employeeController.create);
employeeRoutes.put('/:id', requireAdmin, employeeController.update);
employeeRoutes.delete('/:id', requireAdmin, employeeController.delete);
