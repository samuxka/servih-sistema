import { useEffect, useState, type FormEvent } from 'react';
import { api, type SaleDraft, type SaleDetails } from '../services/api';
import type { Client, Product, Sale } from '../types';

export const sellerInput = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100';
export const sellerButton = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';
export const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const paymentLabels: Record<string, string> = {
  PIX: 'Pix', DINHEIRO: 'Dinheiro', CARTAO_CREDITO: 'Cartão de crédito', CARTAO_DEBITO: 'Cartão de débito'
};

type CartLine = { id: string; name: string; price: number; quantity: number; stock: number };

function initialLines(sale?: SaleDetails, product?: Product): CartLine[] {
  if (!sale) return product ? [{ id: product.id, name: product.name, price: product.price, stock: product.stock, quantity: 1 }] : [];
  const lines = new Map<string, CartLine>();
  for (const item of sale.items) {
    const quantity = (lines.get(item.productId)?.quantity ?? 0) + item.quantity;
    lines.set(item.productId, {
      id: item.productId, name: item.product.name, price: item.unitPrice, quantity,
      stock: item.product.active ? item.product.stock + quantity : quantity
    });
  }
  return [...lines.values()];
}

export function SellerSaleForm({ products, clients, sale, product, onSaved }: {
  products: Product[];
  clients: Client[];
  sale?: SaleDetails;
  product?: Product;
  onSaved: (sale: Sale) => void;
}) {
  const [original] = useState(() => initialLines(sale));
  const [cart, setCart] = useState(() => initialLines(sale, product));
  const [clientId, setClientId] = useState(sale?.clientId ?? '');
  const [clientSearch, setClientSearch] = useState('');
  const [newClient, setNewClient] = useState({ name: '', phone: '', document: '', address: '' });
  const [productId, setProductId] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(sale?.paymentMethod ?? 'PIX');
  const [notes, setNotes] = useState(sale?.notes ?? '');
  const [fee, setFee] = useState<Awaited<ReturnType<typeof api.getCardFee>> | null>(null);
  const [feeError, setFeeError] = useState(false);
  const [feeRetry, setFeeRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const cardPayment = paymentMethod.startsWith('CARTAO_');
  const samePayment = !!sale && paymentMethod === sale.paymentMethod && cart.length === original.length &&
    original.every((line) => cart.some((current) => current.id === line.id && current.quantity === line.quantity));

  useEffect(() => {
    if (!cardPayment || samePayment) return;
    let active = true;
    setFee(null);
    setFeeError(false);
    api.getCardFee().then((value) => { if (active) setFee(value); })
      .catch(() => { if (active) setFeeError(true); });
    return () => { active = false; };
  }, [cardPayment, samePayment, feeRetry]);

  const subtotal = cart.reduce((sum, line) => sum + Math.round(Number((line.price * line.quantity).toFixed(2)) * 100), 0);
  const feeCents = samePayment ? sale.cardFeeCents ?? 0 : !cardPayment || !fee || !cart.length ? 0
    : fee.mode === 'FIXED' ? fee.value : fee.mode === 'PERCENT' ? Math.round(subtotal * fee.value / 10_000) : 0;
  const total = samePayment ? Math.round(sale.totalAmount * 100) : subtotal + feeCents;
  const waitingForFee = cardPayment && !samePayment && !fee;
  const matches = (search: string, ...fields: (string | null | undefined)[]) =>
    fields.some((field) => field?.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')));
  const visibleClients = clients.filter((client) => client.id === clientId || matches(clientSearch, client.name, client.document, client.phone));
  const visibleProducts = products.filter((item) => item.stock > 0 && !cart.some((line) => line.id === item.id) &&
    matches(productSearch, item.name, item.category, item.sku));

  function addProduct() {
    const selected = visibleProducts.find((item) => item.id === productId);
    if (!selected) return;
    const previous = original.find((line) => line.id === selected.id);
    setCart((current) => [...current, {
      id: selected.id, name: selected.name, quantity: 1, price: previous?.price ?? selected.price,
      stock: selected.stock + (previous?.quantity ?? 0)
    }]);
    setProductId('');
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || waitingForFee) return;
    if (!cart.length) { setError('Adicione ao menos um produto.'); return; }
    setSaving(true);
    setError('');
    try {
      const draft: SaleDraft = {
        ...(clientId === 'new' ? { newClient: { ...newClient, name: newClient.name.trim() } } : { clientId }),
        items: cart.map(({ id, quantity }) => ({ productId: id, quantity })),
        paymentMethod, notes,
        expectedTotalCents: cardPayment ? total : undefined,
        expectedUpdatedAt: sale?.updatedAt
      };
      if (clientId === 'new' && !draft.newClient?.name) throw new Error('Informe o nome do cliente.');
      onSaved(sale ? await api.updateSale(sale.id, draft) : await api.createSale(draft));
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Não foi possível salvar.');
      if (cardPayment && !samePayment) setFeeRetry((attempt) => attempt + 1);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <h2 className="text-xl font-bold">{sale ? `Editar venda #${sale.saleNumber || '—'}` : 'Nova venda'}</h2>
      <fieldset disabled={saving} className="space-y-5 disabled:opacity-75">
        <fieldset className="grid gap-3">
          <legend className="mb-2 font-semibold">Cliente</legend>
          <input className={sellerInput} aria-label="Buscar cliente" placeholder="Buscar por nome, CPF ou telefone" value={clientSearch} onChange={(event) => setClientSearch(event.target.value)} />
          <select className={sellerInput} aria-label="Cliente da venda" required value={clientId} onChange={(event) => setClientId(event.target.value)}>
            <option value="">Selecione um cliente</option>
            <option value="new">Cadastrar novo cliente</option>
            {sale && !visibleClients.some(({ id }) => id === sale.clientId) && <option value={sale.clientId}>{sale.client.name}</option>}
            {visibleClients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
          {clientId === 'new' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {([['name', 'Nome'], ['phone', 'Telefone'], ['document', 'CPF ou CNPJ'], ['address', 'Endereço']] as const).map(([field, label]) => (
                <label key={field} className="grid gap-1 text-sm">{label}
                  <input className={sellerInput} required={field === 'name'} value={newClient[field]}
                    onChange={(event) => setNewClient({ ...newClient, [field]: event.target.value })} />
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <fieldset className="grid gap-3">
          <legend className="mb-2 font-semibold">Produtos</legend>
          <input className={sellerInput} aria-label="Buscar produto" placeholder="Buscar por nome, categoria ou SKU" value={productSearch}
            onChange={(event) => { setProductSearch(event.target.value); setProductId(''); }} />
          <div className="flex flex-wrap gap-2">
            <select className={`${sellerInput} min-w-0 flex-1`} aria-label="Produto para adicionar" value={productId} onChange={(event) => setProductId(event.target.value)}>
              <option value="">Selecione um produto</option>
              {visibleProducts.map((item) => <option key={item.id} value={item.id}>{item.name} · {money(item.price)}</option>)}
            </select>
            <button type="button" className={sellerButton} disabled={!productId} onClick={addProduct}>Adicionar</button>
          </div>
          {cart.map((line) => (
            <div key={line.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3 text-sm">
              <div className="min-w-32 flex-1"><p className="font-semibold">{line.name}</p><p>{money(line.price)} por unidade</p></div>
              <label className="flex items-center gap-2">Qtd.
                <input type="number" min={1} max={line.stock} required value={Number.isNaN(line.quantity) ? '' : line.quantity} className={`${sellerInput} w-20`}
                  onChange={(event) => {
                    const quantity = event.target.valueAsNumber;
                    setCart((current) => current.map((item) => item.id === line.id ? { ...item, quantity } : item));
                  }} />
              </label>
              <button type="button" className="font-semibold text-red-700" aria-label={`Remover ${line.name}`}
                onClick={() => setCart((current) => current.filter((item) => item.id !== line.id))}>Remover</button>
            </div>
          ))}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">Forma de pagamento
            <select className={sellerInput} value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}>
              {Object.entries(paymentLabels).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Observações
            <textarea className={sellerInput} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <div>
            <p className="font-bold">Total {waitingForFee || !Number.isFinite(total) ? '—' : money(total / 100)}</p>
            {feeCents > 0 && <p className="text-xs text-slate-600">Inclui {money(feeCents / 100)} de taxa do cartão</p>}
            {waitingForFee && (feeError
              ? <button type="button" className="text-sm text-indigo-700 underline" onClick={() => setFeeRetry((attempt) => attempt + 1)}>Tentar carregar a taxa novamente</button>
              : <p className="text-sm">Carregando taxa do cartão…</p>)}
          </div>
          <button type="submit" className={sellerButton} disabled={waitingForFee || !cart.length}>{saving ? 'Salvando…' : sale ? 'Salvar alterações' : 'Registrar venda'}</button>
        </div>
        {sale?.status === 'COMPLETED' && <p className="text-sm text-slate-600">Alterar itens, cliente ou pagamento exige nova confirmação do administrador.</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </fieldset>
    </form>
  );
}
