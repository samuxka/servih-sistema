import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../services/api';
import type { FinanceSale, FinanceTransaction, FinanceTransactionData } from '../types';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';

type Draft = Omit<FinanceTransactionData, 'amountCents' | 'category'> & {
  amount: string;
  category: string;
  id?: string;
};

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const input = 'rounded-lg border border-slate-300 px-3 py-2 text-sm';
const primary = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';
const categorySuggestions = ['Fornecedores', 'Frete', 'Marketing', 'Impostos', 'Outras receitas', 'Outras despesas'];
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
  const history = [
    ...(rows ?? []).map((row) => ({
      id: 'manual-' + row.id,
      date: new Date(row.date + 'T00:00:00'),
      description: row.description,
      category: row.category || 'Sem categoria',
      type: row.direction === 'INCOME' ? 'Entrada manual' : 'Saída manual',
      status: 'MANUAL' as const,
      amount: (row.direction === 'INCOME' ? 1 : -1) * row.amountCents / 100,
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
      manual: null,
    })),
  ];
  const categories = new Map(history.map(({ category }) => [category.toLocaleLowerCase('pt-BR'), category]));
  const visibleHistory = history.filter((entry) =>
    (!filter || entry.status === filter) &&
    (!categoryFilter || entry.category.toLocaleLowerCase('pt-BR') === categoryFilter)
  ).sort((a, b) => b.date.getTime() - a.date.getTime());
  const suggestions = new Set([...categorySuggestions, ...(rows ?? []).flatMap((row) => row.category ? [row.category] : [])]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || busy) return;
    const data = {
      description: draft.description.trim(),
      category: draft.category.trim(),
      direction: draft.direction,
      date: draft.date,
      amountCents: Math.round(Number(draft.amount) * 100)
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
        <label className="ml-auto flex items-center gap-2 text-xs font-semibold text-slate-600">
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
          setDraft({ description: '', category: '', direction: 'INCOME', amount: '', date: period.end });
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
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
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
                  <td className="px-5 py-3">{statusLabels[row.status]}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap tabular-nums">{money.format(row.amount)}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    {row.manual ? (
                      <>
                        <button type="button" className="mr-3 font-semibold text-indigo-700" onClick={() => {
                          const entry = row.manual;
                          if (!entry) return;
                          setActionError('');
                          setDraft({ ...entry, category: entry.category ?? '', amount: (entry.amountCents / 100).toFixed(2) });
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
              <input list="finance-category-suggestions" maxLength={60} className={input}
                value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })} />
              <datalist id="finance-category-suggestions">
                {[...suggestions].map((category) => <option key={category} value={category} />)}
              </datalist>
            </label>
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
            <label className="grid gap-1 text-sm font-medium">
              Data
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
