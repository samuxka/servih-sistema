import { affiliateRoutes } from './affiliateRoutes';
import { Router } from 'express';
import { siteRoutes } from './siteRoutes';
import { authRoutes } from './authRoutes';
import { employeeRoutes } from './employeeRoutes';
import { productRoutes } from './productRoutes';
import { clientRoutes } from './clientRoutes';
import { saleRoutes } from './saleRoutes';
import { uploadRoutes } from './uploadRoutes';
import { financeRoutes } from './financeRoutes';
import { authMiddleware, requireAdmin } from '../middlewares/auth';
import { getCardFee, setCardFee } from '../lib/financeSettings';
import { productDefaultsRoutes } from './productDefaultsRoutes';

export const routes = Router();

routes.use('/affiliates', affiliateRoutes);
routes.use('/site', siteRoutes);
routes.use('/auth', authRoutes);
routes.use('/employees', employeeRoutes);
routes.use('/products', productRoutes);
routes.use('/clients', clientRoutes);
routes.use('/sales', saleRoutes);
routes.use('/upload', uploadRoutes);
routes.use('/finance/transactions', financeRoutes);
routes.use('/finance/product-defaults', productDefaultsRoutes);

routes.get('/finance/card-fee', authMiddleware, async (_req, res) => {
  try {
    res.json(await getCardFee());
  } catch (error) {
    console.error('Erro ao consultar taxa de cartão:', error);
    res.status(500).json({ error: 'Não foi possível consultar a taxa de cartão' });
  }
});

routes.put('/finance/card-fee', authMiddleware, requireAdmin, async (req, res) => {
  const { mode, value } = req.body ?? {};
  if ((mode !== 'NONE' && mode !== 'FIXED' && mode !== 'PERCENT')
    || !Number.isInteger(value) || value < 0 || value > 2_147_483_647) {
    res.status(400).json({ error: 'Informe um tipo e valor de taxa válidos' });
    return;
  }
  try {
    res.json(await setCardFee(mode, value));
  } catch (error) {
    console.error('Erro ao salvar taxa de cartão:', error);
    res.status(500).json({ error: 'Não foi possível salvar a taxa de cartão' });
  }
});
