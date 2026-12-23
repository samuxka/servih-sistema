import { useEffect, useState } from 'react';
import { Boxes, CircleCheck, Clock, Landmark, RefreshCw, Wallet } from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { FinanceTransactions } from '../components/FinanceTransactions';
import { CardFeeSettingsForm } from '../components/CardFeeSettingsForm';
import { ProductDefaultsForm } from '../components/ProductDefaultsForm';
import { FinanceTrend, type FinanceBucket } from '../components/FinanceTrend';
import { InventoryAdjustmentCards } from '../components/InventoryAdjustmentCards';
import { api } from '../services/api';
import type { DashboardStats, FinanceSale, FinanceTransaction } from '../types';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const paymentLabels: Record<string, string> = {
  PIX: 'Pix',
  DINHEIRO: 'Dinheiro',
  CARTAO_CREDITO: 'Cartão de crédito',
  CARTAO_DEBITO: 'Cartão de débito',
};
const firstDate = '0001-01-01';
const shortcuts = [['day', 'Dia'], ['week', 'Semana'], ['month', 'Mês'], ['year', 'Ano'], ['all', 'Todo o período']] as const;
type Shortcut = typeof shortcuts[number][0];

function currentPeriod(shortcut: Shortcut = 'all') {
  const today = new Date();
  const end = today.toLocaleDateString('sv-SE');
  if (shortcut === 'all') return { start: firstDate, end };
  if (shortcut === 'week') today.setDate(today.getDate() - 6);
  if (shortcut === 'month') today.setDate(1);
  if (shortcut === 'year') today.setMonth(0, 1);
  return { start: today.toLocaleDateString('sv-SE'), end };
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
      <div hidden={tab !== 'transactions'}><FinanceOverview visible={tab === 'transactions'} /></div>
      {tab === 'settings' && <><ProductDefaultsForm /><CardFeeSettingsForm /></>}
    </div>
  );
}

function FinanceOverview({ visible }: { visible: boolean }) {
  const [period, setPeriod] = useState(() => currentPeriod());
  const [activeShortcut, setActiveShortcut] = useState<Shortcut | null>('all');
  const [query, setQuery] = useState(period);
  const [sales, setSales] = useState<FinanceSale[] | null>(null);
  const [error, setError] = useState('');
  const [transactions, setTransactions] = useState<FinanceTransaction[] | null>(null);
  const [transactionError, setTransactionError] = useState('');
  const [transactionRevision, setTransactionRevision] = useState(0);
  const [summary, setSummary] = useState<DashboardStats['summary'] | null>(null);
  const [summaryError, setSummaryError] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setSummaryError(false);
    api.getDashboardStats().then((data: DashboardStats) => { if (active) setSummary(data.summary); })
      .catch(() => { if (active) { setSummary(null); setSummaryError(true); } });
    return () => { active = false; };
  }, [visible, query, transactionRevision]);

  useEffect(() => {
    let active = true;
    const start = new Date(query.start + 'T00:00:00');
    const end = new Date(query.end + 'T00:00:00');
    end.setDate(end.getDate() + 1);
    let timer: ReturnType<typeof setTimeout>;
    async function refreshSales() {
      try {
        const data = await api.getFinanceSales(start.toISOString(), end.toISOString());
        if (active) {
          setSales(data);
          setError('');
        }
      } catch {
        if (active) setError('Não foi possível carregar o financeiro. Tentando novamente.');
      } finally {
        if (active) timer = setTimeout(refreshSales, 5000);
      }
    }
    void refreshSales();
    return () => { active = false; clearTimeout(timer); };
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
  const sellers = new Map<string, { name: string; count: number; cents: number }>();
  const chartStart = query.start === firstDate
    ? [...(sales ?? []).map(({ createdAt }) => new Date(createdAt).toLocaleDateString('sv-SE')),
      ...(transactions ?? []).map(({ date }) => date)].reduce((earliest, date) => date < earliest ? date : earliest, query.end)
    : query.start;
  const startMonth = new Date(chartStart.slice(0, 7) + '-01T00:00:00Z');
  const endMonth = new Date(query.end.slice(0, 7) + '-01T00:00:00Z');
  const startDay = new Date(chartStart + 'T00:00:00Z');
  const endDay = new Date(query.end + 'T00:00:00Z');
  const byDay = (endDay.getTime() - startDay.getTime()) / 86_400_000 < 31;
  const byYear = (endMonth.getUTCFullYear() - startMonth.getUTCFullYear()) * 12 + endMonth.getUTCMonth() - startMonth.getUTCMonth() > 23;
  const buckets = new Map<string, FinanceBucket>();
  const bucketKey = (date: string) => date.slice(0, byDay ? 10 : byYear ? 4 : 7);
  for (const cursor = new Date(byDay ? startDay : startMonth); cursor <= (byDay ? endDay : endMonth);) {
    const key = bucketKey(cursor.toISOString());
    buckets.set(key, { key, income: 0, expense: 0 });
    if (byDay) cursor.setUTCDate(cursor.getUTCDate() + 1);
    else if (byYear) cursor.setUTCFullYear(cursor.getUTCFullYear() + 1, 0, 1);
    else cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  let received = 0;
  let pending = 0;
  for (const sale of sales ?? []) {
    const cents = Math.round(sale.totalAmount * 100);
    if (sale.status === 'COMPLETED') {
      received += cents;
      receivedByMethod.set(sale.paymentMethod, (receivedByMethod.get(sale.paymentMethod) ?? 0) + cents);
      if (sale.employee) {
        const seller = sellers.get(sale.employee.id) ?? { name: sale.employee.name, count: 0, cents: 0 };
        seller.count++;
        seller.cents += cents;
        sellers.set(sale.employee.id, seller);
      }
      const localDate = new Date(sale.createdAt).toLocaleDateString('sv-SE');
      const bucket = buckets.get(bucketKey(localDate));
      if (bucket) bucket.income += cents;
    } else if (sale.status === 'PENDING_PAYMENT') {
      pending += cents;
    }
  }

  let manualNet = 0;
  for (const entry of transactions ?? []) {
    if (entry.paymentStatus === 'PENDING') continue;
    const bucket = buckets.get(bucketKey(entry.date));
    if (entry.direction === 'INCOME') {
      manualNet += entry.amountCents;
      if (bucket) bucket.income += entry.amountCents;
    } else {
      const expense = entry.amountCents + (entry.taxCents ?? 0);
      manualNet -= expense;
      if (bucket) bucket.expense += expense;
    }
  }
  const ranking = [...sellers].sort((a, b) => b[1].cents - a[1].cents || a[1].name.localeCompare(b[1].name, 'pt-BR'));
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
        <StatCard title="Total a pagar" value={summary?.payableTotal == null ? '—' : currency.format(summary.payableTotal)}
          subtitle="Todas as saídas pendentes, com impostos" icon={Clock} color="amber" />
        <StatCard title="Valor investido em estoque" value={summary?.inventoryCost == null ? '—' : currency.format(summary.inventoryCost)}
          subtitle={summary?.inventoryMissingCost ? `Subtotal · ${summary.inventoryMissingCost} produtos sem custo` : 'Quantidade × preço de compra'}
          icon={Boxes} color="purple" />
        <StatCard title="Faturamento potencial do estoque" value={summary?.inventoryValue == null ? '—' : currency.format(summary.inventoryValue)}
          subtitle="Quantidade × preço de venda" icon={Boxes} color="blue" />
      </div>
      {summaryError && <p role="alert" className="text-sm text-red-700">Não foi possível carregar o estoque e o total a pagar.</p>}

      <InventoryAdjustmentCards adjustments={summary?.inventoryAdjustments} />
      <div className="flex flex-wrap gap-2" aria-label="Períodos predefinidos">
        {shortcuts.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={activeShortcut === key}
            className={buttonClass + (activeShortcut === key ? ' bg-indigo-600 text-white' : ' bg-white text-slate-700 border border-slate-200')}
            onClick={() => {
              const next = currentPeriod(key);
              setActiveShortcut(key);
              setPeriod(next);
              refresh(next);
            }}>{label}</button>
        ))}
      </div>
      <form
        className="grid gap-3 sm:flex sm:flex-wrap sm:items-end rounded-xl border border-slate-200 bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault();
          setActiveShortcut(null);
          refresh(period);
        }}
      >
        <label className="grid gap-1 text-xs font-semibold text-slate-600">
          Data inicial
          <input type="date" required className={inputClass} value={period.start === firstDate ? '' : period.start} max={period.end}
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

      {sales && transactions && <FinanceTrend buckets={[...buckets.values()]} />}
      {sales && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="font-bold text-slate-900">Ranking dos vendedores</h2>
          <p className="text-xs text-slate-600">Por valor das vendas concluídas no período filtrado.</p>
          {ranking.length ? (
            <ol className="mt-3 max-h-80 divide-y divide-slate-100 overflow-y-auto">
              {ranking.map(([id, seller], index) => (
                <li key={id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <span><strong className="mr-3 text-indigo-700">{index + 1}º</strong>{seller.name}</span>
                  <span className="text-slate-600">{seller.count} {seller.count === 1 ? 'venda' : 'vendas'} · <strong>{currency.format(seller.cents / 100)}</strong></span>
                </li>
              ))}
            </ol>
          ) : <p className="mt-3 text-sm text-slate-600">Nenhuma venda concluída com vendedor identificado.</p>}
        </section>
      )}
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
