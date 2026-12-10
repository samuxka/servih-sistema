import { useEffect, useState } from 'react';
import { CircleCheck, Clock, Landmark, RefreshCw, Wallet } from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { FinanceTransactions } from '../components/FinanceTransactions';
import { CardFeeSettingsForm } from '../components/CardFeeSettingsForm';
import { api } from '../services/api';
import type { FinanceSale, FinanceTransaction } from '../types';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const paymentLabels: Record<string, string> = {
  PIX: 'Pix',
  DINHEIRO: 'Dinheiro',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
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
  const [tab, setTab] = useState<'transactions' | 'settings'>('transactions');

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6 lg:space-y-6 lg:p-8">
      <nav aria-label="Seções do Financeiro" className="flex flex-wrap gap-2 border-b border-slate-200">
        {([{ id: 'transactions', label: 'Movimentações' }, { id: 'settings', label: 'Configurações' }] as const).map(({ id, label }) => (
          <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}
            className={`border-b-2 px-3 py-3 text-sm font-semibold ${tab === id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-600 hover:text-slate-900'}`}>
            {label}
          </button>
        ))}
      </nav>
      <div hidden={tab !== 'transactions'}><FinanceOverview /></div>
      {tab === 'settings' && <CardFeeSettingsForm />}
    </div>
  );
}

function FinanceOverview() {
  const [period, setPeriod] = useState(currentPeriod);
  const [query, setQuery] = useState(period);
  const [sales, setSales] = useState<FinanceSale[] | null>(null);
  const [error, setError] = useState('');
  const [transactions, setTransactions] = useState<FinanceTransaction[] | null>(null);
  const [transactionError, setTransactionError] = useState('');
  const [transactionRevision, setTransactionRevision] = useState(0);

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

  useEffect(() => {
    let active = true;
    setTransactions(null);
    setTransactionError('');
    api.getFinanceTransactions(query.start, query.end)
      .then((data) => { if (active) setTransactions(data); })
      .catch(() => { if (active) setTransactionError('Não foi possível carregar os lançamentos.'); });
    return () => { active = false; };
  }, [query, transactionRevision]);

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

  const manualNet = (transactions ?? []).reduce((total, entry) =>
    total + (entry.direction === 'INCOME' ? entry.amountCents : -entry.amountCents - (entry.taxCents ?? 0)), 0);
  const cash = sales && transactions ? currency.format((received + manualNet) / 100) : '—';

  const inputClass = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm min-w-0 text-slate-700';
  const buttonClass = 'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold';

  return (
    <div className="space-y-5 lg:space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Caixa do período" value={cash} subtitle="Recebimentos e entradas menos saídas" icon={Landmark} color="indigo" />
        <StatCard title="Total em vendas" value={sales ? currency.format((received + pending) / 100) : '—'} icon={Wallet} color="blue" />
        <StatCard title="Vendas recebidas" value={sales ? currency.format(received / 100) : '—'} icon={CircleCheck} color="emerald" />
        <StatCard title="A receber" value={sales ? currency.format(pending / 100) : '—'} icon={Clock} color="amber" />
      </div>

      <form
        className="grid gap-3 sm:flex sm:flex-wrap sm:items-end rounded-xl border border-slate-200 bg-white p-4"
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

      <FinanceTransactions
        period={query}
        rows={transactions}
        sales={sales}
        loadError={transactionError}
        onChanged={() => setTransactionRevision((value) => value + 1)}
      />
      {error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {!sales && !error && <p role="status" className="p-4 text-sm text-slate-600">Carregando dados financeiros…</p>}
      {sales && (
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
      )}
    </div>
  );
}
