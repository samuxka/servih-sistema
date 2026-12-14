import { useState } from 'react';

export interface FinanceBucket {
  key: string;
  income: number;
  expense: number;
}

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const compact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact' });
const series = [
  { key: 'income', label: 'Entradas', color: '#047857' },
  { key: 'expense', label: 'Saídas pagas', color: '#b45309' },
  { key: 'net', label: 'Saldo', color: '#4338ca' },
] as const;

export function FinanceTrend({ buckets }: { buckets: FinanceBucket[] }) {
  const [selectedKey, setSelectedKey] = useState('');
  const points = buckets.map((bucket) => ({ ...bucket, net: bucket.income - bucket.expense }));
  const current = points.find((bucket) => bucket.key === selectedKey) ?? points[points.length - 1];
  if (!current) return null;
  const values = points.flatMap((point) => [point.income, point.expense, point.net]);
  const max = Math.max(100, ...values);
  const min = Math.min(0, ...values);
  const x = (index: number) => points.length === 1 ? 440 : 90 + index * 700 / (points.length - 1);
  const y = (value: number) => 184 - (value - min) * 150 / (max - min);
  const label = (key: string) => key.split('-').reverse().join('/');

  return (
    <section className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-bold text-slate-900">Visão financeira da empresa</h2>
          <p className="text-xs text-slate-600">Vendas recebidas, entradas manuais, saídas pagas e saldo no período filtrado.</p>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          Período no gráfico
          <select className="rounded-lg border border-slate-300 px-2 py-1.5" value={current.key}
            onChange={(event) => setSelectedKey(event.target.value)}>
            {points.map(({ key }) => <option key={key} value={key}>{label(key)}</option>)}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-slate-700" aria-live="polite">
        {series.map((item) => (
          <span key={item.key} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
            {item.label} <strong>{money.format(current[item.key] / 100)}</strong>
          </span>
        ))}
      </div>
      <div className="overflow-x-auto" role="region" aria-label="Gráfico financeiro" tabIndex={0}>
        <svg viewBox="0 0 820 218" className="block w-full min-w-[510px]" role="img"
          aria-label="Gráfico de linhas de entradas, saídas pagas e saldo">
          {[min, (min + max) / 2, max].map((value) => (
            <g key={value}>
              <line x1="90" x2="790" y1={y(value)} y2={y(value)} stroke="#e2e8f0" />
              <text x="79" y={y(value) + 4} textAnchor="end" fill="#475569" fontSize="12">{compact.format(value / 100)}</text>
            </g>
          ))}
          {series.map((item) => (
            <g key={item.key}>
              <polyline points={points.map((point, index) => `${x(index)},${y(point[item.key])}`).join(' ')}
                fill="none" stroke={item.color} strokeWidth="3" strokeLinejoin="round" />
              {points.map((point, index) => point.key === current.key && (
                <circle key={point.key} cx={x(index)} cy={y(point[item.key])} r="5" fill={item.color} />
              ))}
            </g>
          ))}
          {points.map((point, index) => (index % Math.ceil(points.length / 9) === 0 || index === points.length - 1) && (
            <text key={point.key} x={x(index)} y="208" textAnchor="middle" fill="#475569" fontSize="11">{label(point.key)}</text>
          ))}
        </svg>
      </div>
    </section>
  );
}
