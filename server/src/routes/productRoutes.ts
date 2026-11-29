import { Router } from 'express';
import { productController } from '../controllers/productController';
import { authMiddleware, requireAdmin } from '../middlewares/auth';

export const productRoutes = Router();

productRoutes.use(authMiddleware);

productRoutes.get('/', productController.list);
productRoutes.get('/categories', productController.getCategories);
productRoutes.get('/:id', productController.getById);
productRoutes.post('/', requireAdmin, productController.create);
productRoutes.put('/:id', requireAdmin, productController.update);
productRoutes.delete('/:id', requireAdmin, productController.delete);
