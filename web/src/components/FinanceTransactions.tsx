import { useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../services/api';
import type { FinanceTransaction, FinanceTransactionData } from '../types';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';

type Draft = Omit<FinanceTransactionData, 'amountCents'> & { amount: string; id?: string };

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const input = 'rounded-lg border border-slate-300 px-3 py-2 text-sm';
const primary = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';

export function FinanceTransactions({ period }: { period: { start: string; end: string } }) {
  const [rows, setRows] = useState<FinanceTransaction[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<FinanceTransaction | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setRows(null);
    setLoadError('');
    api.getFinanceTransactions(period.start, period.end)
      .then((data) => { if (active) setRows(data); })
      .catch(() => { if (active) setLoadError('Não foi possível carregar os lançamentos.'); });
    return () => { active = false; };
  }, [period, revision]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || busy) return;
    const data = {
      description: draft.description.trim(),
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
      setRevision((value) => value + 1);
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
      setRevision((value) => value + 1);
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
        <h2 className="font-bold text-slate-900">Lançamentos manuais</h2>
        <button type="button" className={primary + ' inline-flex items-center gap-2'} onClick={() => {
          setActionError('');
          setDraft({ description: '', direction: 'INCOME', amount: '', date: period.end });
        }}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo lançamento
        </button>
      </div>
      {(loadError || (!draft && actionError)) && (
        <p role="alert" className="px-5 pb-4 text-sm text-red-700">{loadError || actionError}</p>
      )}
      {!rows && !loadError && <p role="status" className="px-5 pb-5 text-sm text-slate-600">Carregando lançamentos…</p>}
      {rows?.length === 0 && <p className="px-5 pb-5 text-sm text-slate-600">Nenhum lançamento manual neste período.</p>}
      {!!rows?.length && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th scope="col" className="px-5 py-3">Data</th>
                <th scope="col" className="px-5 py-3">Descrição</th>
                <th scope="col" className="px-5 py-3">Tipo</th>
                <th scope="col" className="px-5 py-3 text-right">Valor</th>
                <th scope="col" className="px-5 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-5 py-3 whitespace-nowrap">{row.date.split('-').reverse().join('/')}</td>
                  <td className="px-5 py-3 break-words max-w-xs">{row.description}</td>
                  <td className="px-5 py-3">{row.direction === 'INCOME' ? 'Entrada' : 'Saída'}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">{money.format(row.amountCents / 100)}</td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <button type="button" className="mr-3 font-semibold text-indigo-700" onClick={() => {
                      setActionError('');
                      setDraft({ ...row, amount: (row.amountCents / 100).toFixed(2) });
                    }}>Editar</button>
                    <button type="button" className="font-semibold text-red-700" onClick={() => {
                      setActionError('');
                      setDeleting(row);
                    }}>Excluir</button>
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
