import { AffiliateLink } from '../components/AffiliateLink';
import { useEffect, useState } from 'react';
import { BookOpen, ClipboardList, LogOut, Package, Plus, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Modal } from '../components/Modal';
import { api, type SaleDetails } from '../services/api';
import type { Client, Product, Sale } from '../types';
import { Login } from './Login';
import { SellerSaleForm, money, paymentLabels, sellerButton, sellerInput } from './SellerSaleForm';

const sections = [
  { id: 'home', title: 'Início', icon: BookOpen },
  { id: 'catalog', title: 'Catálogo', icon: Package },
  { id: 'sale', title: 'Nova venda', icon: Plus },
  { id: 'history', title: 'Minhas vendas', icon: ClipboardList },
  { id: 'commission', title: 'Comissão', icon: Wallet }
] as const;
type Section = typeof sections[number]['id'];
const statusLabels = { COMPLETED: 'Pagamento confirmado', PENDING_PAYMENT: 'Aguardando pagamento', CANCELLED: 'Cancelada' };
const card = 'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5';
const secondary = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50';

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Não foi possível concluir. Tente novamente.';
}

export function SellerPortal() {
  const { user, loading } = useAuth();
  useEffect(() => { document.title = 'Servih - Área do Vendedor'; }, []);
  if (loading) return <p role="status" className="p-8 text-slate-600">Carregando sua sessão…</p>;
  if (user?.role !== 'EMPLOYEE') return <Login />;
  return <SellerWorkspace key={user.id} name={user.name} />;
}

function SellerWorkspace({ name }: { name: string }) {
  const { logout } = useAuth();
  const [section, setSection] = useState<Section>('home');
  const [products, setProducts] = useState<Product[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [sales, setSales] = useState<Sale[] | null>(null);
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof api.getMyDailySummary>>>();
  const [commission, setCommission] = useState<Awaited<ReturnType<typeof api.getMyCommission>>>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [photo, setPhoto] = useState('');
  const [editing, setEditing] = useState<SaleDetails>();
  const [initialProduct, setInitialProduct] = useState<Product>();
  const [formKey, setFormKey] = useState(0);
  const [removing, setRemoving] = useState<Sale>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let pending = false;
    async function ping() {
      if (pending || document.visibilityState !== 'visible') return;
      pending = true;
      try { await api.sendPresence(); } catch { /* Retry at the next interval. */ }
      finally { pending = false; }
    }
    void ping();
    const timer = window.setInterval(ping, 30_000);
    document.addEventListener('visibilitychange', ping);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', ping); };
  }, []);

  useEffect(() => {
    let current = true;
    setError('');
    async function load() {
      try {
        if (section === 'home') {
          const start = new Date();
          start.setHours(0, 0, 0, 0);
          const end = new Date(start);
          end.setDate(end.getDate() + 1);
          const data = await api.getMyDailySummary(start.toISOString(), end.toISOString());
          if (current) setSummary(data);
        } else if (section === 'history') {
          const data = await api.getSales({ limit: 100 });
          if (current) setSales(data);
        } else if (section === 'commission') {
          const data = await api.getMyCommission();
          if (current) setCommission(data);
        } else if (section === 'sale') {
          const [catalog, wallet] = await Promise.all([api.getProducts({ activeOnly: 'true' }), api.getClients()]);
          if (current) { setProducts(catalog); setClients(wallet); }
        } else {
          const data = await api.getProducts({ activeOnly: 'true' });
          if (current) setProducts(data);
        }
      } catch (error) {
        if (current) setError(errorMessage(error));
      }
    }
    void load();
    return () => { current = false; };
  }, [section, revision]);

  function newSale(product?: Product) {
    setEditing(undefined);
    setInitialProduct(product);
    setViewingProduct(null);
    setFormKey((key) => key + 1);
    setSection('sale');
  }

  async function edit(id: string) {
    setBusy(true);
    setError('');
    try {
      setEditing(await api.getSaleById(id));
      setInitialProduct(undefined);
      setFormKey((key) => key + 1);
      setSection('sale');
    } catch (error) {
      setError(errorMessage(error));
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!removing) return;
    setBusy(true);
    setError('');
    try {
      await api.deleteSale(removing.id);
      setSales((current) => current?.filter(({ id }) => id !== removing.id) ?? []);
      setNotice('Venda excluída e estoque devolvido.');
      setRevision((value) => value + 1);
    } catch (error) {
      setError(errorMessage(error));
    } finally { setBusy(false); setRemoving(undefined); }
  }

  function saved(sale: Sale) {
    setEditing(undefined);
    setInitialProduct(undefined);
    setFormKey((key) => key + 1);
    setSection('history');
    setNotice(`Venda #${sale.saleNumber || '—'} salva. ${statusLabels[sale.status]}.`);
    setRevision((value) => value + 1);
  }

  const categories = [...new Set(products.map((product) => product.category))].sort();
  const query = search.trim().toLocaleLowerCase('pt-BR');
  const visibleProducts = products.filter((product) => (!category || product.category === category) &&
    [product.name, product.category, product.sku].some((field) => field?.toLocaleLowerCase('pt-BR').includes(query)));
  const gallery = viewingProduct ? [...new Set([viewingProduct.imageUrl, ...(viewingProduct.images ?? [])].filter((url): url is string => !!url))] : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/servih-logo.png" alt="" className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain" />
            <div className="min-w-0"><h1 className="text-sm font-bold sm:text-base">Área do Vendedor</h1><p className="truncate text-sm text-slate-300">{name}</p></div>
          </div>
          <button type="button" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-slate-800" onClick={logout}>
            <LogOut size={16} aria-hidden="true" /> Sair
          </button>
        </div>
      </header>
      <nav aria-label="Área do vendedor" className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-1 px-4 py-2 sm:px-6">
          {sections.map(({ id, title, icon: Icon }) => (
            <button type="button" key={id} aria-current={section === id ? 'page' : undefined}
              onClick={() => { setNotice(''); setSection(id); }}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${section === id ? 'bg-indigo-100 text-indigo-900' : 'text-slate-700 hover:bg-slate-100'}`}>
              <Icon size={16} aria-hidden="true" /> {title}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-6">
        {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
          <button className={secondary} type="button" onClick={() => setRevision((value) => value + 1)}>Atualizar dados</button>
        </div>}
        {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}

        {section === 'home' && <>
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Minhas vendas de hoje</h2>
            <div className="flex flex-wrap items-start gap-2">
              <AffiliateLink />
              <button type="button" className={sellerButton} onClick={() => newSale()}>Registrar venda</button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className={card}><p className="text-sm text-slate-600">Pedidos registrados</p><p className="text-2xl font-bold">{summary?.count ?? '—'}</p></div>
            <div className={card}><p className="text-sm text-slate-600">Total registrado</p><p className="text-2xl font-bold">{summary ? money(summary.total) : '—'}</p></div>
          </div>
        </>}

        {section === 'catalog' && <>
          <h2 className="text-xl font-bold">Catálogo</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className={sellerInput} aria-label="Buscar no catálogo" placeholder="Buscar por produto ou SKU" value={search} onChange={(event) => setSearch(event.target.value)} />
            <select className={sellerInput} aria-label="Categoria" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">Todas as categorias</option>{categories.map((value) => <option key={value}>{value}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((product) => <article key={product.id} className={card}>
              {(product.imageUrl || product.images?.[0]) && <img className="mb-3 aspect-video w-full rounded-lg bg-slate-100 object-contain" alt=""
                src={api.getImageUrl(product.imageUrl || product.images?.[0])} />}
              <p className="text-xs text-slate-600">{product.category}</p>
              <h3 className="font-bold">{product.name}</h3>
              <p className="text-sm text-slate-700">{money(product.price)} · {product.stock > 0 ? `${product.stock} em estoque` : 'Esgotado'}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={secondary} onClick={() => { setPhoto(product.imageUrl || product.images?.[0] || ''); setViewingProduct(product); }}>Ver detalhes</button>
                <button type="button" className={sellerButton} disabled={product.stock <= 0} onClick={() => newSale(product)}>Vender</button>
              </div>
            </article>)}
          </div>
          {!visibleProducts.length && <p className="text-sm text-slate-600">Nenhum produto para exibir.</p>}
        </>}

        <div hidden={section !== 'sale'}>
          {editing && <button type="button" className={`${secondary} mb-3`} onClick={() => newSale()}>Começar uma nova venda</button>}
          <SellerSaleForm key={formKey} sale={editing} product={initialProduct} products={products} clients={clients} onSaved={saved} />
        </div>

        {section === 'history' && <>
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Minhas vendas</h2>
            <button type="button" className={secondary} onClick={() => setRevision((value) => value + 1)}>Atualizar</button>
          </div>
          {sales === null && !error && <p role="status">Carregando vendas…</p>}
          {sales?.length === 0 && <p className="text-sm text-slate-600">Você ainda não registrou vendas.</p>}
          {sales?.map((sale) => (
            <article key={sale.id} className={card}>
              <div className="flex flex-wrap justify-between gap-2">
                <h3 className="font-bold">Venda #{sale.saleNumber || '—'} · {sale.client.name}</h3>
                <strong>{money(sale.totalAmount)}</strong>
              </div>
              <p className="mt-1 text-sm text-slate-600">{new Date(sale.createdAt).toLocaleString('pt-BR')} · {paymentLabels[sale.paymentMethod] ?? sale.paymentMethod}</p>
              <p className="mt-1 text-sm font-medium text-slate-700">{statusLabels[sale.status]}</p>
              <details className="my-3 text-sm text-slate-700">
                <summary className="cursor-pointer">Itens e observações</summary>
                <ul className="mt-2 space-y-1">
                  {sale.items.map((item) => <li key={item.id}>{item.quantity} × {item.product?.name ?? 'Produto'} · {money(item.subtotal)}</li>)}
                </ul>
                {sale.notes && <p className="mt-2">{sale.notes}</p>}
              </details>
              {sale.status !== 'CANCELLED' && <div className="flex gap-3">
                <button type="button" disabled={busy} className={secondary} onClick={() => void edit(sale.id)}>Editar</button>
                <button type="button" disabled={busy} className="px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50" onClick={() => setRemoving(sale)}>Excluir</button>
              </div>}
            </article>
          ))}
        </>}

        {section === 'commission' && <section className={card}>
          <h2 className="text-xl font-bold">Comissão do mês</h2>
          {!commission && !error && <p role="status" className="mt-3">Carregando comissão…</p>}
          {commission && <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <div><dt className="text-sm text-slate-600">Vendas confirmadas</dt><dd className="text-xl font-bold">{commission.salesCount}</dd></div>
            <div><dt className="text-sm text-slate-600">Base da comissão</dt><dd className="text-xl font-bold">{money(commission.commissionBaseCents / 100)}</dd></div>
            <div><dt className="text-sm text-slate-600">Minha comissão</dt><dd className="text-xl font-bold">{commission.commissionCents == null ? 'Não configurada' : money(commission.commissionCents / 100)}</dd></div>
          </dl>}
        </section>}
      </main>

      <Modal isOpen={!!viewingProduct} title={viewingProduct?.name ?? 'Produto'} onClose={() => setViewingProduct(null)}>
        {viewingProduct && <div className="space-y-3">
          {photo && <img src={api.getImageUrl(photo)} alt={viewingProduct.name} className="max-h-72 w-full rounded-lg bg-slate-50 object-contain" />}
          {gallery.length > 1 && <div className="flex flex-wrap gap-2">
            {gallery.map((image, index) => <button key={image} type="button" aria-pressed={image === photo} aria-label={`Ver foto ${index + 1}`}
              className={`rounded-lg border-2 ${image === photo ? 'border-indigo-600' : 'border-transparent'}`} onClick={() => setPhoto(image)}>
              <img src={api.getImageUrl(image)} alt="" className="h-12 w-12 rounded-md object-cover" />
            </button>)}
          </div>}
          {viewingProduct.description && <p className="whitespace-pre-wrap text-sm text-slate-700">{viewingProduct.description}</p>}
          <p className="font-semibold">{money(viewingProduct.price)} · {viewingProduct.stock > 0 ? `${viewingProduct.stock} em estoque` : 'Esgotado'}</p>
          <button type="button" className={sellerButton} disabled={viewingProduct.stock <= 0} onClick={() => newSale(viewingProduct)}>Vender</button>
        </div>}
      </Modal>
      <ConfirmDialog isOpen={!!removing} isLoading={busy} onClose={() => { if (!busy) setRemoving(undefined); }}
        title="Excluir venda?" message="Os itens voltarão ao estoque e o lançamento financeiro será removido. Caso tenha havido uma cobrança fora do sistema, faça o estorno no meio de pagamento."
        onConfirm={() => void remove()} />
    </div>
  );
}
