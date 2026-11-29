import { Router } from 'express';
import { authController } from '../controllers/authController';
import { authMiddleware } from '../middlewares/auth';

export const authRoutes = Router();

authRoutes.get('/setup-status', authController.setupStatus);
authRoutes.post('/register-admin', authController.registerAdmin);
authRoutes.post('/login', authController.login);
authRoutes.get('/me', authMiddleware, authController.me);
