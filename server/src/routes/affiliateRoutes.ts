import { Router, type Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { authMiddleware, requireAdmin, type AuthenticatedRequest } from '../middlewares/auth';

export const affiliateRoutes = Router();
const objectId = /^[a-f\d]{24}$/i;
const contactCode = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

affiliateRoutes.post('/contacts', async (req, res) => {
  const { referral } = req.body ?? {};
  if (typeof referral !== 'string' || !objectId.test(referral)) {
    res.status(400).json({ error: 'Link de indicação inválido' });
    return;
  }
  try {
    const seller = await prisma.user.findFirst({
      where: { id: referral.toLowerCase(), active: true, role: 'EMPLOYEE' },
      select: { id: true, name: true }
    });
    if (!seller) {
      res.status(404).json({ error: 'Link de indicação inativo' });
      return;
    }
    const contact = await prisma.affiliateContact.create({
      data: { sellerId: seller.id, sellerName: seller.name },
      select: { id: true }
    });
    res.status(201).json({ code: contact.id, sellerName: seller.name });
  } catch (error) {
    console.error('Erro ao registrar indicação:', error);
    res.status(500).json({ error: 'Não foi possível registrar a indicação' });
  }
});

affiliateRoutes.use(authMiddleware);

affiliateRoutes.get('/me/link', (req: AuthenticatedRequest, res) => {
  if (req.user?.role !== 'EMPLOYEE') {
    res.status(403).json({ error: 'Disponível apenas para vendedores.' });
    return;
  }
  sendLink(req.user.id, res);
});

function sendLink(id: string, res: Response) {
  try {
    const url = new URL(process.env.SITE_URL ?? '');
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('URL inválida');
    url.searchParams.set('ref', id);
    res.json({ url: url.href });
  } catch {
    res.status(503).json({ error: 'Configure SITE_URL na API com o endereço da landing page.' });
  }
}

affiliateRoutes.use(requireAdmin);

affiliateRoutes.get('/sellers/:id/link', async (req, res) => {
  try {
    const seller = objectId.test(req.params.id) && await prisma.user.findFirst({
      where: { id: req.params.id, active: true, role: 'EMPLOYEE' },
      select: { id: true }
    });
    if (!seller) {
      res.status(404).json({ error: 'Vendedor ativo não encontrado' });
      return;
    }
    sendLink(seller.id, res);
  } catch (error) {
    console.error('Erro ao consultar link de afiliado:', error);
    res.status(500).json({ error: 'Não foi possível consultar o link' });
  }
});

affiliateRoutes.get('/contacts', async (req, res) => {
  try {
    res.json(await prisma.affiliateContact.findMany({
      where: req.query.available === 'true'
        ? { OR: [{ saleId: null }, { saleId: { isSet: false } }] }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100
    }));
  } catch (error) {
    console.error('Erro ao consultar indicações:', error);
    res.status(500).json({ error: 'Não foi possível consultar as indicações' });
  }
});

class AttributionError extends Error {}

affiliateRoutes.put('/sales/:id', async (req, res) => {
  const { id } = req.params;
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toLowerCase() : '';
  if (!objectId.test(id) || !contactCode.test(code)) {
    res.status(400).json({ error: 'Selecione uma indicação válida.' });
    return;
  }
  try {
    const attribution = await prisma.$transaction(async tx => {
      const [contact, sale] = await Promise.all([
        tx.affiliateContact.findUnique({ where: { id: code } }),
        tx.sale.findUnique({ where: { id }, select: { affiliateContactId: true, status: true } })
      ]);
      if (!contact) throw new AttributionError('Indicação não encontrada.');
      if (!sale || sale.status === 'CANCELLED') throw new AttributionError('Venda indisponível para vinculação.');
      const data = {
        affiliateContactId: contact.id,
        affiliateSellerId: contact.sellerId,
        affiliateSellerName: contact.sellerName
      };
      if (sale.affiliateContactId === code && contact.saleId === id) return data;
      if (sale.affiliateContactId || contact.saleId) {
        throw new AttributionError('A venda ou a indicação já está vinculada.');
      }
      const seller = await tx.user.findUnique({ where: { id: contact.sellerId }, select: { id: true } });
      if (!seller) throw new AttributionError('Vendedor não encontrado.');
      await tx.affiliateContact.update({ where: { id: code }, data: { saleId: id } });
      await tx.sale.update({ where: { id }, data });
      return data;
    });
    res.json(attribution);
  } catch (error) {
    if (error instanceof AttributionError) {
      res.status(409).json({ error: error.message });
      return;
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      res.status(409).json({ error: 'A venda ou a indicação foi alterada. Atualize e tente novamente.' });
      return;
    }
    console.error('Erro ao vincular indicação:', error);
    res.status(500).json({ error: 'Não foi possível vincular a indicação' });
  }
});
