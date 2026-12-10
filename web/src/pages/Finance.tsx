import { useEffect, useState } from 'react';
import { CircleCheck, Clock, RefreshCw, Wallet } from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { FinanceTransactions } from '../components/FinanceTransactions';
import { api } from '../services/api';
import type { FinanceSale } from '../types';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });
const paymentLabels: Record<string, string> = {
  PIX: 'Pix',
  DINHEIRO: 'Dinheiro',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
};
const statusLabels: Record<FinanceSale['status'], string> = {
  COMPLETED: 'Recebido',
  PENDING_PAYMENT: 'Pendente',
  CANCELLED: 'Cancelado',
};
const statusClasses: Record<FinanceSale['status'], string> = {
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  PENDING_PAYMENT: 'bg-amber-50 text-amber-800',
  CANCELLED: 'bg-slate-100 text-slate-600',
};

function currentPeriod() {
  const today = new Date();
  const end = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');
  return { start: end.slice(0, 7) + '-01', end };
}

export function Finance() {
  const [period, setPeriod] = useState(currentPeriod);
  const [query, setQuery] = useState(period);
  const [sales, setSales] = useState<FinanceSale[] | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<FinanceSale['status'] | ''>('');

  useEffect(() => {
    let active = true;
    const start = new Date(query.start + 'T00:00:00');
    const end = new Date(query.end + 'T00:00:00');
    end.setDate(end.getDate() + 1);
    api.getFinanceSales(start.toISOString(), end.toISOString())
      .then((data) => {
        if (active) setSales(data);
      })
      .catch(() => {
        if (active) setError('Não foi possível carregar o financeiro. Tente atualizar novamente.');
      });

    return () => { active = false; };
  }, [query]);

  const refresh = (nextPeriod: typeof period) => {
    setSales(null);
    setError('');
    setQuery({ ...nextPeriod });
  };

  const receivedByMethod = new Map<string, number>();
  let received = 0;
  let pending = 0;
  for (const sale of sales ?? []) {
    const cents = Math.round(sale.totalAmount * 100);
    if (sale.status === 'COMPLETED') {
      received += cents;
      receivedByMethod.set(sale.paymentMethod, (receivedByMethod.get(sale.paymentMethod) ?? 0) + cents);
    } else if (sale.status === 'PENDING_PAYMENT') {
      pending += cents;
    }
  }

  const visibleSales = sales?.filter((sale) => !status || sale.status === status);
  const inputClass = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700';
  const buttonClass = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold';

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
      <form
        className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault();
          refresh(period);
        }}
      >
        <label className="grid gap-1 text-xs font-semibold text-slate-600">
          Data inicial
          <input type="date" required className={inputClass} value={period.start} max={period.end}
            onChange={(event) => setPeriod({ ...period, start: event.target.value })} />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-slate-600">
          Data final
          <input type="date" required className={inputClass} value={period.end} min={period.start}
            onChange={(event) => setPeriod({ ...period, end: event.target.value })} />
        </label>
        <button type="submit" className={buttonClass + ' bg-indigo-600 text-white hover:bg-indigo-700'}>
          Aplicar período
        </button>
        <button type="button" onClick={() => refresh(query)} className={buttonClass + ' bg-slate-100 text-slate-700 hover:bg-slate-200'}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Atualizar
        </button>
      </form>

      <FinanceTransactions period={query} />
      {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {!sales && !error && <p role="status" className="p-4 text-sm text-slate-600">Carregando dados financeiros…</p>}
      {sales && (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <StatCard title="Total em vendas" value={currency.format((received + pending) / 100)} icon={Wallet} />
            <StatCard title="Recebido" value={currency.format(received / 100)} icon={CircleCheck} color="emerald" />
            <StatCard title="A receber" value={currency.format(pending / 100)} icon={Clock} color="amber" />
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-bold text-slate-900">Recebido por forma de pagamento</h2>
            {receivedByMethod.size === 0 ? (
              <p className="mt-3 text-sm text-slate-600">Nenhum pagamento confirmado para os pedidos do período.</p>
            ) : (
              <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[...receivedByMethod].sort((a, b) => b[1] - a[1]).map(([method, cents]) => (
                  <div key={method} className="rounded-lg bg-slate-50 p-3">
                    <dt className="text-xs font-medium text-slate-600">{paymentLabels[method] ?? method}</dt>
                    <dd className="mt-1 font-bold text-slate-900">{currency.format(cents / 100)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
              <h2 className="font-bold text-slate-900">Pagamentos dos pedidos</h2>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                Situação
                <select className={inputClass} value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
                  <option value="">Todas</option>
                  {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
            {visibleSales?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th scope="col" className="px-5 py-3">Pedido</th>
                      <th scope="col" className="px-5 py-3">Data do pedido</th>
                      <th scope="col" className="px-5 py-3">Cliente</th>
                      <th scope="col" className="px-5 py-3">Pagamento</th>
                      <th scope="col" className="px-5 py-3">Situação</th>
                      <th scope="col" className="px-5 py-3 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {visibleSales.map((sale) => (
                      <tr key={sale.id}>
                        <td className="px-5 py-3 font-semibold">{sale.saleNumber == null ? '—' : '#' + sale.saleNumber}</td>
                        <td className="px-5 py-3">{dateFormat.format(new Date(sale.createdAt))}</td>
                        <td className="px-5 py-3">{sale.client.name}</td>
                        <td className="px-5 py-3">{paymentLabels[sale.paymentMethod] ?? sale.paymentMethod}</td>
                        <td className="px-5 py-3">
                          <span className={'rounded-full px-2.5 py-1 text-xs font-semibold ' + statusClasses[sale.status]}>
                            {statusLabels[sale.status]}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums">{currency.format(sale.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-5 pb-5 text-sm text-slate-600">Nenhum pedido encontrado com os filtros selecionados.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
