import { useState } from 'react';
import type { DashboardStats } from '../types';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const axisCurrency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact' });
const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' });

export function MonthlySalesChart({ months }: { months: NonNullable<DashboardStats['monthlySales']> }) {
  const [selectedMonth, setSelectedMonth] = useState<string>();
  const maxAmount = Math.max(1, ...months.map(({ amount }) => amount));
  const magnitude = 10 ** Math.floor(Math.log10(maxAmount));
  const ceiling = Math.ceil(maxAmount / magnitude) * magnitude;
  const points = months.map((entry, index) => ({
    ...entry,
    label: monthFormat.format(new Date(entry.month + '-01T00:00:00Z')),
    x: 90 + index * 690 / Math.max(1, months.length - 1),
    y: 180 - (entry.amount / ceiling) * 150,
  }));
  const selected = points.find(({ month }) => month === selectedMonth) ?? points[points.length - 1];
  if (!selected) return null;

  return (
    <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-900">Vendas por mês</h2>
          <p className="text-xs text-slate-500">Vendas concluídas por mês do pedido · últimos 12 meses</p>
        </div>
        <p aria-live="polite" className="text-sm text-slate-600">
          {selected.label} · <strong className="text-indigo-700">{currency.format(selected.amount)}</strong> · {selected.count} {selected.count === 1 ? 'venda' : 'vendas'}
        </p>
      </div>
      <div className="mt-4 overflow-x-auto" role="region" aria-label="Gráfico mensal de vendas" tabIndex={0}>
        <svg viewBox="0 0 820 218" className="mx-auto block w-full min-w-[560px] max-w-5xl" aria-label="Valor mensal das vendas em reais">
          {[0, 1, 2, 3].map((step) => (
            <g key={step} aria-hidden="true">
              <line x1="90" x2="780" y1={180 - step * 50} y2={180 - step * 50} stroke="#e2e8f0" />
              <text x="78" y={184 - step * 50} textAnchor="end" fill="#475569" fontSize="12">
                {axisCurrency.format(ceiling * step / 3)}
              </text>
            </g>
          ))}
          <polyline points={points.map(({ x, y }) => `${x},${y}`).join(' ')}
            fill="none" stroke="#4f46e5" strokeWidth="3" strokeLinejoin="round" />
          {points.map(({ month, label, amount, x, y }) => (
            <g key={month}>
              <circle cx={x} cy={y} r={month === selected.month ? 6 : 4} fill="#4f46e5" aria-hidden="true" />
              <circle cx={x} cy={y} r="18" fill="transparent" role="button" tabIndex={0}
                aria-label={`${label}: ${currency.format(amount)}`}
                aria-pressed={month === selected.month}
                onFocus={() => setSelectedMonth(month)} onPointerEnter={() => setSelectedMonth(month)}
                onClick={() => setSelectedMonth(month)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedMonth(month);
                  }
                }} />
              <text x={x} y="207" textAnchor="middle" fill="#475569" fontSize="11" aria-hidden="true">{label}</text>
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}
