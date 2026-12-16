import { Tag } from 'lucide-react';
import type { DashboardStats } from '../types';
import { StatCard } from './StatCard';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function InventoryAdjustmentCards({ adjustments }: { adjustments?: DashboardStats['summary']['inventoryAdjustments'] }) {
  if (!adjustments?.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold text-slate-900">Ajustes sobre o estoque</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {adjustments.map(({ key, name, cents }) => (
          <StatCard key={key} title={name} value={money.format(cents / 100)}
            subtitle="Valor estimado sobre as unidades em estoque" icon={Tag} color="indigo" />
        ))}
      </div>
    </section>
  );
}
