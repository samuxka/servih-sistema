import 'dotenv/config';
import { prisma } from '../lib/prisma';

async function migrateFinance() {
  await prisma.$runCommandRaw({
    createIndexes: 'FinanceTransaction',
    indexes: [{ key: { date: 1, createdAt: 1 }, name: 'FinanceTransaction_date_createdAt_idx' }]
  });

  await prisma.$runCommandRaw({
    createIndexes: 'FinanceEntry',
    indexes: [
      { key: { saleId: 1 }, name: 'FinanceEntry_saleId_key', unique: true },
      { key: { createdAt: 1 }, name: 'FinanceEntry_createdAt_idx' }
    ]
  });

  await prisma.$runCommandRaw({
    aggregate: 'Sale',
    pipeline: [
      {
        $project: {
          _id: 0,
          saleId: '$_id',
          totalAmount: 1,
          paymentMethod: { $ifNull: ['$paymentMethod', 'PIX'] },
          status: { $ifNull: ['$status', 'PENDING_PAYMENT'] },
          createdAt: 1,
          updatedAt: { $ifNull: ['$updatedAt', '$createdAt'] }
        }
      },
      {
        $merge: {
          into: 'FinanceEntry',
          on: 'saleId',
          whenMatched: [{
            $replaceWith: {
              $cond: [
                { $gt: ['$$new.updatedAt', '$updatedAt'] },
                { $mergeObjects: ['$$ROOT', '$$new'] },
                '$$ROOT'
              ]
            }
          }],
          whenNotMatched: 'insert'
        }
      }
    ],
    cursor: {}
  });

  const result = await prisma.$runCommandRaw({ count: 'FinanceEntry' });
  console.log(`Coleção FinanceEntry disponível com ${result.n} registros.`);
}

migrateFinance()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Falha na migração financeira: ${message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, '[URI do MongoDB]')}`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
