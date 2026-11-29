import { Router } from 'express';
import { clientController } from '../controllers/clientController';
import { authMiddleware, requireAdmin } from '../middlewares/auth';

export const clientRoutes = Router();

clientRoutes.use(authMiddleware);

clientRoutes.get('/', clientController.list);
clientRoutes.get('/:id', clientController.getById);
clientRoutes.post('/', clientController.create); // Funcionário também pode cadastrar cliente na hora da venda
clientRoutes.put('/:id', clientController.update);
clientRoutes.delete('/:id', requireAdmin, clientController.delete);
