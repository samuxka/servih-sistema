import { useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../services/api';
import type { FinanceSale, FinanceTransaction, FinanceTransactionData } from '../types';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';

type Draft = Omit<FinanceTransactionData, 'amountCents' | 'category' | 'taxCents' | 'taxRateBps'> & {
  amount: string;
  tax: string;
  taxMode: 'fixed' | 'percent';
  category: string;
  id?: string;
};

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 });
const input = 'min-w-0 max-w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';
const primary = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';
const calendar = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });
const paymentLabels: Record<string, string> = {
  PIX: 'Pix',
  DINHEIRO: 'Dinheiro',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
};
const statusLabels = {
  COMPLETED: 'Recebido',
  PENDING_PAYMENT: 'Pendente',
  CANCELLED: 'Cancelado',
  MANUAL: 'Lançamento manual',
  EXPENSE_PAID: 'Saída paga',
  EXPENSE_PENDING: 'A pagar',
};

interface FinanceTransactionsProps {
  period: { start: string; end: string };
  rows: FinanceTransaction[] | null;
  sales: FinanceSale[] | null;
  loadError: string;
  onChanged: () => void;
}

export function FinanceTransactions({ period, rows, sales, loadError, onChanged }: FinanceTransactionsProps) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<FinanceTransaction | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [filter, setFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [usedCategories, setUsedCategories] = useState<string[]>([]);
  const [categoryLoadError, setCategoryLoadError] = useState(false);
  const [newCategory, setNewCategory] = useState(false);
  const editing = draft !== null;

  useEffect(() => {
    if (!editing) return;
    let active = true;
    setCategoryLoadError(false);
    api.getFinanceCategories()
      .then((data) => { if (active) setUsedCategories(data); })
      .catch(() => { if (active) setCategoryLoadError(true); });
    return () => { active = false; };
  }, [editing]);

  const history = [
    ...(rows ?? []).map((row) => ({
      id: 'manual-' + row.id,
      date: new Date(row.date + 'T00:00:00'),
      description: row.description,
      category: row.category || 'Sem categoria',
      type: row.direction === 'INCOME' ? 'Entrada manual' : 'Saída manual',
      status: row.direction === 'INCOME' ? 'MANUAL' as const
        : row.paymentStatus === 'PENDING' ? 'EXPENSE_PENDING' as const : 'EXPENSE_PAID' as const,
      amount: row.direction === 'INCOME' ? row.amountCents / 100 : -(row.amountCents + (row.taxCents ?? 0)) / 100,
      tax: row.direction === 'EXPENSE' ? (row.taxCents ?? 0) : 0,
      taxRateBps: row.taxRateBps,
      manual: row,
    })),
    ...(sales ?? []).map((sale) => ({
      id: 'sale-' + sale.id,
      date: new Date(sale.createdAt),
      description: `${sale.saleNumber == null ? 'Pedido' : 'Pedido #' + sale.saleNumber} · ${sale.client.name}`,
      category: 'Vendas',
      type: paymentLabels[sale.paymentMethod] ?? sale.paymentMethod,
      status: sale.status,
      amount: sale.totalAmount,
      tax: 0,
      taxRateBps: null,
      manual: null,
    })),
  ];
  const categories = new Map(history.map(({ category }) => [category.toLocaleLowerCase('pt-BR'), category]));
  const visibleHistory = history.filter((entry) =>
    (!filter || entry.status === filter) &&
    (!categoryFilter || entry.category.toLocaleLowerCase('pt-BR') === categoryFilter)
  ).sort((a, b) => b.date.getTime() - a.date.getTime());
  const categoryChoices = new Map(usedCategories.map((name) => [name.toLocaleLowerCase('pt-BR'), name]));
  if (draft?.category && !newCategory) categoryChoices.set(draft.category.toLocaleLowerCase('pt-BR'), draft.category);
  const baseCents = Math.round(Number(draft?.amount || 0) * 100);
  const taxInput = draft?.direction === 'EXPENSE' && draft.tax !== '' ? Math.round(Number(draft.tax) * 100) : null;
  const taxRateBps = draft?.taxMode === 'percent' ? taxInput : null;
  const calculatedTax = taxRateBps === null ? (taxInput ?? 0) : Math.round(baseCents * taxRateBps / 10_000);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || busy) return;
    const data = {
      description: draft.description.trim(),
      category: draft.category.trim(),
      direction: draft.direction,
      date: draft.date,
      taxCents: draft.taxMode === 'fixed' ? taxInput : null,
      taxRateBps,
      paymentStatus: draft.direction === 'EXPENSE' ? draft.paymentStatus ?? 'PAID' : undefined,
      dueDate: draft.direction === 'EXPENSE' ? draft.dueDate || null : null,
      amountCents: baseCents,
    };
    setBusy(true);
    setActionError('');
    try {
      if (draft.id) await api.updateFinanceTransaction(draft.id, data);
      else await api.createFinanceTransaction(data);
      setDraft(null);
      onChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    setActionError('');
    try {
      await api.deleteFinanceTransaction(deleting.id);
      onChanged();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Não foi possível excluir.');
    } finally {
      setDeleting(null);
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <h2 className="font-bold text-slate-900">Histórico de transferências</h2>
        <label className="flex items-center sm:ml-auto gap-2 text-xs font-semibold text-slate-600">
          Situação
          <select className={input} value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="">Todas</option>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          Categoria
          <select className={input} value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
            <option value="">Todas</option>
            {categoryFilter && !categories.has(categoryFilter) && <option value={categoryFilter}>{categoryFilter}</option>}
            {[...categories].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <button type="button" className={primary + ' inline-flex items-center gap-2'} onClick={() => {
          setActionError('');
          setNewCategory(false);
          setDraft({ description: '', category: '', direction: 'INCOME', amount: '', tax: '', taxMode: 'fixed', date: period.end });
        }}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo lançamento
        </button>
      </div>
      {(loadError || (!draft && actionError)) && (
        <p role="alert" className="px-5 pb-4 text-sm text-red-700">{loadError || actionError}</p>
      )}
      {!rows && !loadError && <p role="status" className="px-5 pb-5 text-sm text-slate-600">Carregando lançamentos…</p>}
      {rows && sales && visibleHistory.length === 0 && <p className="px-5 pb-5 text-sm text-slate-600">Nenhuma movimentação encontrada.</p>}
      {visibleHistory.length > 0 && (
        <div className="overflow-x-auto" role="region" aria-label="Histórico de transferências" tabIndex={0}>
          <table className="min-w-[760px] w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th scope="col" className="px-5 py-3">Data</th>
                <th scope="col" className="px-5 py-3">Descrição</th>
                <th scope="col" className="px-5 py-3">Categoria</th>
                <th scope="col" className="px-5 py-3">Tipo</th>
                <th scope="col" className="px-5 py-3">Situação</th>
                <th scope="col" className="px-5 py-3 text-right">Valor</th>
                <th scope="col" className="px-5 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {visibleHistory.map((row) => (
                <tr key={row.id}>
                  <td className="px-5 py-3 whitespace-nowrap">{calendar.format(row.date)}</td>
                  <td className="px-5 py-3 break-words max-w-xs">{row.description}</td>
                  <td className="px-5 py-3">{row.category}</td>
                  <td className="px-5 py-3">{row.type}</td>
                  <td className="px-5 py-3">
                    {statusLabels[row.status]}
                    {row.manual?.dueDate && <span className="block whitespace-nowrap text-xs text-slate-500">
                      Vence {calendar.format(new Date(row.manual.dueDate + 'T00:00:00'))}
                    </span>}
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap tabular-nums">
                    {money.format(row.amount)}
                    {row.tax > 0 && (
                      <span className="block text-xs text-slate-500">
                        Inclui {money.format(row.tax / 100)} de imposto
                        {row.taxRateBps != null && ` (${percent.format(row.taxRateBps / 10_000)})`}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    {row.manual ? (
                      <>
                        <button type="button" className="mr-3 font-semibold text-indigo-700" onClick={() => {
                          const entry = row.manual;
                          if (!entry) return;
                          setActionError('');
                          setNewCategory(false);
                          setDraft({
                            ...entry,
                            category: entry.category ?? '',
                            amount: (entry.amountCents / 100).toFixed(2),
                            tax: entry.taxRateBps != null
                              ? (entry.taxRateBps / 100).toFixed(2)
                              : entry.taxCents ? (entry.taxCents / 100).toFixed(2) : '',
                            taxMode: entry.taxRateBps != null ? 'percent' : 'fixed',
                          });
                        }}>Editar</button>
                        <button type="button" className="font-semibold text-red-700" onClick={() => {
                          setActionError('');
                          setDeleting(row.manual);
                        }}>Excluir</button>
                      </>
                    ) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal isOpen={!!draft} onClose={() => { if (!busy) setDraft(null); }}
        title={draft?.id ? 'Editar lançamento' : 'Novo lançamento'}>
        {draft && (
          <form onSubmit={save} className="space-y-4">
            <label className="grid gap-1 text-sm font-medium">
              Descrição
              <input required maxLength={200} className={input} value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Categoria
              <select className={input}
                value={newCategory ? 'new' : draft.category ? 'category:' + draft.category.toLocaleLowerCase('pt-BR') : ''}
                onChange={(event) => {
                  const value = event.target.value;
                  setNewCategory(value === 'new');
                  setDraft({ ...draft, category: categoryChoices.get(value.slice('category:'.length)) ?? '' });
                }}>
                <option value="">Sem categoria</option>
                {[...categoryChoices].map(([key, name]) => <option key={key} value={'category:' + key}>{name}</option>)}
                <option value="new">+ Nova categoria</option>
              </select>
            </label>
            {categoryLoadError && <p role="status" className="text-sm text-amber-700">Não foi possível carregar as categorias usadas.</p>}
            {newCategory && (
              <label className="grid gap-1 text-sm font-medium">
                Nome da nova categoria
                <input required maxLength={60} className={input} value={draft.category}
                  onChange={(event) => setDraft({ ...draft, category: event.target.value })} />
              </label>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium">
                Tipo
                <select className={input} value={draft.direction}
                  onChange={(event) => setDraft({ ...draft, direction: event.target.value === 'INCOME' ? 'INCOME' : 'EXPENSE' })}>
                  <option value="INCOME">Entrada</option>
                  <option value="EXPENSE">Saída</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Valor (R$)
                <input required type="number" step="0.01" min="0.01" max="21474836.47" className={input}
                  value={draft.amount} onChange={(event) => setDraft({ ...draft, amount: event.target.value })} />
              </label>
            </div>
            {draft.direction === 'EXPENSE' && (
              <fieldset className="space-y-3 rounded-lg border border-slate-200 p-3">
                <legend className="px-1 text-sm font-medium">Imposto adicional</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm font-medium">
                    Forma de cálculo
                    <select className={input} value={draft.taxMode}
                      onChange={(event) => setDraft({ ...draft, taxMode: event.target.value === 'percent' ? 'percent' : 'fixed', tax: '' })}>
                      <option value="fixed">Valor fixo</option>
                      <option value="percent">Porcentagem</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm font-medium">
                    {draft.taxMode === 'percent' ? 'Alíquota (%)' : 'Valor do imposto (R$)'}
                    <input type="number" step="0.01" min="0" max="21474836.47" className={input}
                      value={draft.tax} onChange={(event) => setDraft({ ...draft, tax: event.target.value })} />
                  </label>
                </div>
                <p aria-live="polite" className="text-sm text-slate-700">
                  Imposto {money.format(calculatedTax / 100)} · <strong>Total da saída {money.format((baseCents + calculatedTax) / 100)}</strong>
                </p>
              </fieldset>
            )}
            {draft.direction === 'EXPENSE' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm font-medium">
                  Situação do pagamento
                  <select className={input} value={draft.paymentStatus ?? 'PAID'}
                    onChange={(event) => {
                      const status = event.target.value === 'PENDING' ? 'PENDING' : 'PAID';
                      setDraft({ ...draft, paymentStatus: status,
                        date: status === 'PAID' && draft.paymentStatus === 'PENDING' ? new Date().toLocaleDateString('sv-SE') : draft.date });
                    }}>
                    <option value="PAID">Pago</option>
                    <option value="PENDING">Pendente</option>
                  </select>
                </label>
                <label className="grid gap-1 text-sm font-medium">
                  Vencimento
                  <input type="date" className={input} value={draft.dueDate ?? ''} required={draft.paymentStatus === 'PENDING'}
                    onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })} />
                </label>
              </div>
            )}
            <label className="grid gap-1 text-sm font-medium">
              {draft.direction === 'EXPENSE' && draft.paymentStatus !== 'PENDING' ? 'Data do pagamento' : 'Data do lançamento'}
              <input required type="date" className={input} value={draft.date}
                onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
            </label>
            {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
            <button type="submit" className={primary} disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
          </form>
        )}
      </Modal>
      <ConfirmDialog isOpen={!!deleting} title="Excluir lançamento"
        message={`Deseja excluir o lançamento “${deleting?.description ?? ''}”?`}
        onClose={() => { if (!busy) setDeleting(null); }}
        onConfirm={remove} isLoading={busy} />
    </section>
  );
}
