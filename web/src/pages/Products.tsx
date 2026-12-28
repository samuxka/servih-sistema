import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Package, 
  Tag, 
  DollarSign, 
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  Upload,
  X
} from 'lucide-react';
import { api } from '../services/api';
import { Product } from '../types';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ProductActionMenu, type VisibilityChange } from '../components/ProductActionMenu';
import { ProductPricingFields, pricingDraft, pricingPayload, salePriceCents, type PricingDraft } from '../components/ProductPricingFields';

export const Products: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [updatingProducts, setUpdatingProducts] = useState<string[]>([]);
  const [actionError, setActionError] = useState('');

  // Modal Criar/Editar
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pricing, setPricing] = useState<PricingDraft | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    stock: '',
    category: 'Geral',
    sku: '',
    images: [] as string[],
    instagramUrl: '',
    hidePrice: false,
    active: true
  });
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  // Exclusão
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const [prodsData, catsData] = await Promise.all([
        api.getProducts({
          search: search || undefined,
          category: selectedCategory || undefined
        }),
        api.getCategories()
      ]);
      setProducts(prodsData);
      setCategories(catsData);
    } catch (err: any) {
      console.error('Erro ao buscar produtos:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, selectedCategory]);

  const loadPricingDefaults = async () => {
    const defaults = await api.getProductDefaults();
    setPricing({ ...pricingDraft({ purchaseCostCents: 0, ...defaults }), purchaseCost: '' });
  };

  const handleOpenCreate = async () => {
    try {
      await loadPricingDefaults();
    } catch {
      alert('Não foi possível carregar os padrões de preço. Tente novamente.');
      return;
    }
    setEditingProduct(null);
    setFormData({
      name: '',
      description: '',
      price: '',
      stock: '10',
      category: categories[0] || 'Geral',
      sku: '',
      images: [],
      instagramUrl: '',
      hidePrice: false,
      active: true
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (prod: Product) => {
    setEditingProduct(prod);
    setPricing(prod.pricing ? pricingDraft(prod.pricing) : null);
    const existingImages = [...new Set([...(prod.imageUrl ? [prod.imageUrl] : []), ...(prod.images ?? [])])];

    setFormData({
      name: prod.name,
      description: prod.description || '',
      price: String(prod.price),
      stock: String(prod.stock),
      category: prod.category,
      sku: prod.sku || '',
      images: existingImages,
      instagramUrl: prod.instagramUrl ?? '',
      hidePrice: prod.hidePrice ?? false,
      active: prod.active
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingImage || isSaving) return;
    setFormError('');
    setIsSaving(true);

    try {
      const composition = pricing ? pricingPayload(pricing) : undefined;
      const payload = {
        name: formData.name,
        description: formData.description,
        price: composition ? salePriceCents(composition) / 100 : parseFloat(formData.price),
        pricing: composition,
        stock: parseInt(formData.stock, 10) || 0,
        category: formData.category,
        sku: formData.sku || null,
        imageUrl: formData.images[0] ?? null,
        images: formData.images,
        instagramUrl: formData.instagramUrl.trim() || null,
        hidePrice: formData.hidePrice,
        active: formData.active
      };

      if (!Number.isFinite(payload.price) || payload.price < 0 || (composition && payload.price > 21474836.47)) {
        throw new Error('Informe um preço válido');
      }

      if (editingProduct) {
        await api.updateProduct(editingProduct.id, payload);
      } else {
        await api.createProduct(payload);
      }
      setIsModalOpen(false);
      loadProducts();
    } catch (err: any) {
      setFormError(err.message || 'Erro ao salvar produto');
    } finally {
      setIsSaving(false);
    }
  };

  const handleVisibilityChange = async (id: string, change: VisibilityChange) => {
    setActionError('');
    setUpdatingProducts(previous => [...previous, id]);
    try {
      await api.updateProduct(id, change);
      setProducts(previous => previous.map(product => product.id === id ? { ...product, ...change } : product));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Não foi possível atualizar a visibilidade do produto.');
    } finally {
      setUpdatingProducts(previous => previous.filter(productId => productId !== id));
    }
  };

  const handleDelete = async () => {
    if (!deletingProduct) return;
    setIsDeleting(true);
    try {
      await api.deleteProduct(deletingProduct.id);
      setDeletingProduct(null);
      loadProducts();
    } catch (err: any) {
      alert(err.message || 'Erro ao remover produto');
    } finally {
      setIsDeleting(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Catálogo & Gestão de Produtos</h1>
          <p className="text-xs text-slate-500 mt-1">
            Cadastre os produtos que estarão disponíveis no catálogo e vendas do App Mobile
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-colors active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Produto</span>
        </button>
      </div>

      {/* Filtros e Busca */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, SKU ou descrição..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="max-w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="">Todas as Categorias</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {actionError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</p>}

      {/* Grid de Produtos */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-slate-400">Carregando catálogo de produtos...</p>
          </div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">Nenhum produto cadastrado</p>
            <p className="text-xs text-slate-400 mt-1">Clique em 'Novo Produto' para adicionar itens ao catálogo</p>
          </div>
        ) : (
          <div className="overflow-x-auto" role="region" aria-label="Tabela de produtos" tabIndex={0}>
            <table className="min-w-[760px] w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-4 px-6">Produto</th>
                  <th className="py-4 px-6">Categoria</th>
                  <th className="py-4 px-6">Preço Unitário</th>
                  <th className="py-4 px-6">Estoque</th>
                  <th className="py-4 px-6">Status</th>
                  <th className="py-4 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {products.map((prod) => (
                  <tr key={prod.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3.5">
                        {prod.imageUrl ? (
                          <img
                            src={api.getImageUrl(prod.imageUrl)}
                            alt={prod.name}
                            className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                            <ImageIcon className="w-5 h-5" />
                          </div>
                        )}
                        <div>
                          <p className="font-bold text-slate-800 text-sm">{prod.name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {prod.sku && (
                              <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                                SKU: {prod.sku}
                              </span>
                            )}
                            <p className="text-slate-400 text-[11px] truncate max-w-xs">{prod.description}</p>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        <Tag className="w-3 h-3 text-slate-400" />
                        <span>{prod.category}</span>
                      </span>
                    </td>

                    <td className="py-4 px-6">
                      <span className="text-sm font-extrabold text-slate-900">
                        {formatCurrency(prod.price)}
                      </span>
                    </td>

                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold ${
                        prod.stock <= 5
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-slate-100 text-slate-700'
                      }`}>
                        {prod.stock <= 5 && <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />}
                        <span>{prod.stock} em estoque</span>
                      </span>
                    </td>

                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        prod.active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}>
                        {prod.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>

                    <td className="py-4 px-6 text-right">
                      <ProductActionMenu
                        product={prod}
                        busy={updatingProducts.includes(prod.id)}
                        onEdit={() => handleOpenEdit(prod)}
                        onDelete={() => setDeletingProduct(prod)}
                        onVisibilityChange={change => void handleVisibilityChange(prod.id, change)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Criação / Edição */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          if (!uploadingImage && !isSaving) setIsModalOpen(false);
        }}
        title={editingProduct ? 'Editar Produto' : 'Cadastrar Novo Produto'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="sticky top-0 z-10 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 shadow-sm">
            <label className="grid min-w-0 content-start gap-1 text-xs font-semibold text-slate-700">
              Preço de compra (R$)
              {pricing ? <input type="number" step="0.01" min="0" max="21474836.47" required
                value={pricing.purchaseCost} onChange={event => setPricing({ ...pricing, purchaseCost: event.target.value })}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm" /> : (
                <input type="text" readOnly value="Não cadastrado"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-normal text-slate-500" />
              )}
            </label>
            <label className="grid min-w-0 content-start gap-1 text-xs font-semibold text-slate-700">
              Preço de venda (R$)
              {pricing ? <output aria-live="polite" className="block rounded-lg bg-indigo-50 px-2.5 py-2 text-sm font-bold text-indigo-700">
                {pricing.purchaseCost === '' ? '—' : formatCurrency(salePriceCents(pricingPayload(pricing)) / 100)}
              </output> : (
                <input type="number" step="0.01" min="0" required value={formData.price}
                  onChange={event => setFormData({ ...formData, price: event.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm" />
              )}
            </label>
          </div>
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nome do Produto *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ex: Teclado Mecânico RGB"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {pricing ? <ProductPricingFields draft={pricing} onChange={setPricing} /> : (
            <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700"
              onClick={() => { loadPricingDefaults().catch(() => setFormError('Não foi possível carregar os padrões de preço.')); }}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Compor preço de venda
            </button>
          )}

          <label className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={formData.hidePrice}
              onChange={e => setFormData({ ...formData, hidePrice: e.target.checked })}
              className="h-4 w-4 accent-indigo-600" />
            Ocultar preço no site
          </label>

          <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
            Link da publicação no Instagram
            <input type="url" maxLength={2048} value={formData.instagramUrl}
              onChange={e => setFormData({ ...formData, instagramUrl: e.target.value })}
              placeholder="https://www.instagram.com/p/..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-normal" />
            <span className="font-normal text-slate-500">Opcional. Aceita links de publicações e Reels.</span>
          </label>

          <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
            Quantidade em Estoque *
            <input
              type="number"
              required
              value={formData.stock}
              onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
              placeholder="Ex: 25"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Categoria</label>
              <input
                type="text"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                placeholder="Ex: Informática, Acessórios"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Código / SKU</label>
              <input
                type="text"
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                placeholder="Ex: TEC-K2-001"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Fotos do Produto ({formData.images.length})
              </label>
            </div>

            {/* Grid de Fotos Carregadas */}
            {formData.images.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-3">
                {formData.images.map((imgUrl, index) => (
                  <div key={imgUrl} className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                    <img src={api.getImageUrl(imgUrl)} alt={`Foto ${index + 1}`} className="aspect-square w-full object-cover" />
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => setFormData((previous) => ({
                        ...previous,
                        images: previous.images.filter((url) => url !== imgUrl)
                      }))}
                      className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                      aria-label={`Remover foto ${index + 1}`}
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      aria-pressed={index === 0}
                      aria-label={`Usar foto ${index + 1} como capa`}
                      onClick={() => setFormData((previous) => ({
                        ...previous,
                        images: [imgUrl, ...previous.images.filter((url) => url !== imgUrl)]
                      }))}
                      className={`w-full px-1 py-2 text-[10px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-600 ${index === 0 ? 'bg-indigo-100 text-indigo-800' : 'bg-white text-slate-700 hover:bg-indigo-50'}`}
                    >
                      {index === 0 ? 'Capa' : 'Usar como capa'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Botão de Upload Múltiplo */}
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 hover:border-indigo-400 bg-slate-50 hover:bg-indigo-50/20 rounded-xl p-5 cursor-pointer transition-colors">
              <Upload className="w-6 h-6 text-slate-400 mb-1" />
              <span className="text-xs font-semibold text-slate-700">
                {uploadingImage ? 'Enviando foto(s)...' : '+ Adicionar foto(s) por upload'}
              </span>
              <span className="text-[10px] text-slate-400 mt-0.5">Selecione uma ou várias fotos (JPG, PNG, WEBP)</span>
              <input
                type="file"
                multiple
                accept="image/*"
                disabled={uploadingImage || isSaving}
                className="hidden"
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length === 0) return;
                  try {
                    setUploadingImage(true);
                    setFormError('');
                    const res = await api.uploadMultipleImages(files);
                    setFormData((prev) => ({
                      ...prev,
                      images: [...new Set([...prev.images, ...res.images])]
                    }));
                  } catch (err: any) {
                    setFormError(err.message || 'Erro ao fazer upload das imagens');
                  } finally {
                    setUploadingImage(false);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Descrição do Produto</label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Descreva detalhes, especificações técnicas e garantia..."
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="productActiveCheckbox"
              checked={formData.active}
              onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
              className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
            />
            <label htmlFor="productActiveCheckbox" className="text-xs font-semibold text-slate-700 cursor-pointer">
              Disponível nos catálogos do site e do aplicativo
            </label>
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              disabled={isSaving || uploadingImage}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || uploadingImage}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-colors disabled:opacity-50"
            >
              {isSaving ? 'Salvando...' : editingProduct ? 'Salvar Alterações' : 'Cadastrar Produto'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        isOpen={Boolean(deletingProduct)}
        onClose={() => setDeletingProduct(null)}
        onConfirm={handleDelete}
        title="Remover Produto"
        message={`Tem certeza que deseja remover "${deletingProduct?.name}"? Caso já tenha sido vendido, ele será apenas inativado para manter o histórico de vendas.`}
        isLoading={isDeleting}
      />
    </div>
  );
};
