import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { routes } from './routes';
import { UPLOADS_DIR } from './middlewares/upload';
import { getJwtSecret } from './lib/jwtSecret';

dotenv.config();
getJwtSecret();

const app = express();
const port = process.env.PORT || 3333;

app.use(cors({
  origin: '*', // Permite web e mobile
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Servir arquivos estáticos da pasta de uploads
app.use('/uploads', express.static(UPLOADS_DIR));

// Rota de status/healthcheck
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    system: 'Servih API (Web & Mobile)',
    features: { finance: true, financeTransactionCategories: true, financePercentageTax: true, productPricing: true, dashboardFinancialMetrics: true, clientReferrals: true, financeProductDefaults: true, financeHistoryRecovery: true, inventoryAdjustmentCards: true, sellerPresence: true, sellerSaleManagement: true, sellerWebPortal: true },
    timestamp: new Date().toISOString()
  });
});

app.use('/api', routes);

app.listen(port, () => {
  console.log(`🚀 Servidor Servih rodando em http://localhost:${port}`);
  console.log(`📦 Healthcheck: http://localhost:${port}/health`);
  console.log(`🔌 API: http://localhost:${port}/api`);
});
