import { Router } from 'express';
import { authRoutes } from './authRoutes';
import { employeeRoutes } from './employeeRoutes';
import { productRoutes } from './productRoutes';
import { clientRoutes } from './clientRoutes';
import { saleRoutes } from './saleRoutes';
import { uploadRoutes } from './uploadRoutes';
import { financeRoutes } from './financeRoutes';

export const routes = Router();

routes.use('/auth', authRoutes);
routes.use('/employees', employeeRoutes);
routes.use('/products', productRoutes);
routes.use('/clients', clientRoutes);
routes.use('/sales', saleRoutes);
routes.use('/upload', uploadRoutes);
routes.use('/finance/transactions', financeRoutes);
