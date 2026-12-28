import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { applyProductDefaults, calculateProductPricing, productDetails } from '../lib/productPricing';
import { getProductDefaults } from '../lib/financeSettings';
import type { AuthenticatedRequest } from '../middlewares/auth';

async function resolvePricing(input: unknown) {
  const parsed = calculateProductPricing(input, false);
  if (!parsed) return null;
  const defaults = await getProductDefaults();
  return applyProductDefaults(parsed.pricing, defaults.adjustments, defaults.rbt12Cents);
}

function parseInstagramUrl(value: unknown): string | null {
  if (value === null || (typeof value === 'string' && !value.trim())) return null;
  if (typeof value !== 'string' || value.length > 2048) throw new Error('Instagram inválido');
  const url = new URL(value.trim());
  if (url.protocol !== 'https:' || !['instagram.com', 'www.instagram.com'].includes(url.hostname)
    || url.username || url.password || url.port || !/^\/(p|reel|reels|tv)\/[\w-]+\/?$/.test(url.pathname)) {
    throw new Error('Instagram inválido');
  }
  return `https://www.instagram.com${url.pathname}`;
}

export const productController = {
  async listPublic(_req: Request, res: Response): Promise<void> {
    try {
      const products = await prisma.product.findMany({
        where: { active: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          name: true,
          description: true,
          category: true,
          price: true,
          stock: true,
          imageUrl: true,
          images: true,
          instagramUrl: true,
          hidePrice: true
        }
      });

      res.json(products.map(({ stock, images, imageUrl, ...product }) => ({
        ...product,
        price: product.hidePrice ? null : product.price,
        available: stock > 0,
        imageUrl: imageUrl || images?.[0] || null,
        images: [...new Set([imageUrl, ...(images || [])].filter(Boolean))]
      })));
    } catch (error) {
      console.error('Erro ao carregar catálogo público:', error);
      res.status(500).json({ error: 'Erro ao carregar catálogo público' });
    }
  },

  async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { search, category, activeOnly } = req.query;

      const searchStr = search && String(search).trim() !== '' && String(search) !== 'undefined' ? String(search).trim() : null;
      const categoryStr = category && String(category).trim() !== '' && String(category) !== 'undefined' && String(category) !== 'Todas' ? String(category).trim() : null;

      const where: any = {};
      if (req.user?.role !== 'ADMIN' || activeOnly === 'true') {
        where.active = true;
      }
      if (categoryStr) {
        where.category = categoryStr;
      }
      if (searchStr) {
        where.OR = [
          { name: { contains: searchStr, mode: 'insensitive' } },
          { description: { contains: searchStr, mode: 'insensitive' } },
          { sku: { contains: searchStr, mode: 'insensitive' } }
        ];
      }

      const products = await prisma.product.findMany({
        where,
        orderBy: { name: 'asc' },
        select: { ...productDetails, pricing: req.user?.role === 'ADMIN' }
      });

      res.json(products);
    } catch (error) {
      console.error('Erro ao listar produtos:', error);
      res.status(500).json({ error: 'Erro ao listar produtos' });
    }
  },

  async getCategories(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const categories = await prisma.product.findMany({
        where: req.user?.role === 'ADMIN' ? {} : { active: true },
        select: { category: true },
        distinct: ['category']
      });
      res.json(categories.map(c => c.category));
    } catch (error) {
      res.status(500).json({ error: 'Erro ao buscar categorias' });
    }
  },

  async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const product = await prisma.product.findUnique({
        where: { id },
        select: { ...productDetails, pricing: req.user?.role === 'ADMIN' }
      });

      if (!product || (!product.active && req.user?.role !== 'ADMIN')) {
        res.status(404).json({ error: 'Produto não encontrado' });
        return;
      }

      res.json(product);
    } catch (error) {
      console.error('Erro ao buscar produto:', error);
      res.status(500).json({ error: 'Erro ao buscar produto' });
    }
  },

  async create(req: Request, res: Response): Promise<void> {
    try {
      const { name, description, price, pricing, stock, category, sku, imageUrl, images, active, hidePrice, instagramUrl } = req.body;
      let instagram: string | null | undefined;
      try {
        instagram = instagramUrl === undefined ? undefined : parseInstagramUrl(instagramUrl);
      } catch {
        res.status(400).json({ error: 'Informe um link HTTPS de uma publicação ou Reel do Instagram.' });
        return;
      }
      const calculated = pricing == null ? null : await resolvePricing(pricing);
      if (pricing != null && !calculated) {
        res.status(400).json({ error: 'Confira o preço de compra e os valores adicionados' });
        return;
      }
      if (calculated && price !== undefined && calculated.price !== Number(price)) {
        res.status(409).json({ error: 'Os padrões de preço mudaram. Reabra o produto e confira o total.' });
        return;
      }

      if (!name || (!calculated && (price == null || !Number.isFinite(Number(price)) || Number(price) < 0))) {
        res.status(400).json({ error: 'Nome e preço são obrigatórios' });
        return;
      }

      if (sku) {
        const existingSku = await prisma.product.findUnique({
          where: { sku: String(sku).trim() }
        });
        if (existingSku) {
          res.status(400).json({ error: 'Já existe um produto com este SKU/Código' });
          return;
        }
      }

      // Constrói lista de imagens
      let imagesList: string[] = [];
      if (Array.isArray(images)) {
        imagesList = images.filter((img) => typeof img === 'string' && img.trim() !== '');
      } else if (imageUrl) {
        imagesList = [imageUrl];
      }

      const mainImage = imagesList.length > 0 ? imagesList[0] : (imageUrl || null);

      const product = await prisma.product.create({
        data: {
          name,
          description: description || null,
          price: calculated?.price ?? Number(price),
          pricing: calculated?.pricing,
          stock: stock !== undefined ? Number(stock) : 0,
          category: category || 'Geral',
          sku: sku ? String(sku).trim() : null,
          imageUrl: mainImage,
          images: imagesList,
          instagramUrl: instagram,
          hidePrice: hidePrice === true,
          active: active !== undefined ? Boolean(active) : true
        }
      });

      res.status(201).json(product);
    } catch (error) {
      console.error('Erro ao criar produto:', error);
      res.status(500).json({ error: 'Erro ao criar produto' });
    }
  },

  async update(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { name, description, price, pricing, stock, category, sku, imageUrl, images, active, hidePrice, instagramUrl } = req.body;
      let instagram: string | null | undefined;
      try {
        instagram = instagramUrl === undefined ? undefined : parseInstagramUrl(instagramUrl);
      } catch {
        res.status(400).json({ error: 'Informe um link HTTPS de uma publicação ou Reel do Instagram.' });
        return;
      }
      const calculated = pricing == null ? null : await resolvePricing(pricing);
      if ((pricing != null && !calculated) || (!calculated && price !== undefined
        && (price === null || !Number.isFinite(Number(price)) || Number(price) < 0))) {
        res.status(400).json({ error: 'Confira o preço de compra e os valores adicionados' });
        return;
      }
      if (calculated && price !== undefined && calculated.price !== Number(price)) {
        res.status(409).json({ error: 'Os padrões de preço mudaram. Reabra o produto e confira o total.' });
        return;
      }

      const product = await prisma.product.findUnique({ where: { id } });
      if (!product) {
        res.status(404).json({ error: 'Produto não encontrado' });
        return;
      }

      if (sku && sku !== product.sku) {
        const existingSku = await prisma.product.findUnique({
          where: { sku: String(sku).trim() }
        });
        if (existingSku) {
          res.status(400).json({ error: 'Já existe um produto com este SKU/Código' });
          return;
        }
      }

      let imagesList = product.images;
      let mainImage = product.imageUrl;

      if (images !== undefined) {
        imagesList = Array.isArray(images)
          ? images.filter((img) => typeof img === 'string' && img.trim() !== '')
          : [];
        mainImage = imagesList.length > 0 ? imagesList[0] : (imageUrl || null);
      } else if (imageUrl !== undefined) {
        mainImage = imageUrl;
        if (imageUrl && !imagesList.includes(imageUrl)) {
          imagesList = [imageUrl, ...imagesList];
        }
      }

      const updated = await prisma.product.update({
        where: { id },
        data: {
          name: name ?? undefined,
          description,
          price: calculated?.price ?? (price !== undefined ? Number(price) : undefined),
          pricing: calculated?.pricing ?? (price !== undefined && Number(price) !== product.price ? null : undefined),
          stock: stock !== undefined ? Number(stock) : undefined,
          category: category ?? undefined,
          sku: sku !== undefined ? (sku ? String(sku).trim() : null) : undefined,
          imageUrl: images !== undefined || imageUrl !== undefined ? mainImage : undefined,
          images: images !== undefined || imageUrl !== undefined ? imagesList : undefined,
          instagramUrl: instagram,
          hidePrice: typeof hidePrice === 'boolean' ? hidePrice : undefined,
          active: active !== undefined ? Boolean(active) : undefined
        }
      });

      res.json(updated);
    } catch (error) {
      console.error('Erro ao atualizar produto:', error);
      res.status(500).json({ error: 'Erro ao atualizar produto' });
    }
  },

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const itemsCount = await prisma.saleItem.count({ where: { productId: id } });
      if (itemsCount > 0) {
        // Se já foi vendido, apenas desativa
        await prisma.product.update({
          where: { id },
          data: { active: false }
        });
        res.json({ message: 'Produto desativado com sucesso (registros de vendas preservados)' });
        return;
      }

      await prisma.product.delete({ where: { id } });
      res.json({ message: 'Produto removido com sucesso' });
    } catch (error) {
      console.error('Erro ao remover produto:', error);
      res.status(500).json({ error: 'Erro ao remover produto' });
    }
  }
};
