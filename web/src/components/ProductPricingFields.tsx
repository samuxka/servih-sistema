import { Plus, X } from 'lucide-react';
import type { ProductPricing } from '../types';

type Adjustment = Omit<ProductPricing['adjustments'][number], 'value'> & { id: number; value: string };
export type PricingDraft = {
  purchaseCost: string; adjustments: Adjustment[]; excludedDefaults: string[];
  rbt12: string; rbt12Overridden: boolean;
};

let nextAdjustmentId = 0;
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fieldClass = 'min-w-0 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500';

export function pricingDraft(pricing?: ProductPricing): PricingDraft {
  return {
    purchaseCost: pricing ? (pricing.purchaseCostCents / 100).toFixed(2) : '',
    excludedDefaults: pricing?.excludedDefaults ?? [],
    rbt12: pricing?.rbt12Cents == null ? '' : (pricing.rbt12Cents / 100).toFixed(2),
    rbt12Overridden: pricing?.rbt12Overridden ?? false,
    adjustments: pricing?.adjustments.map((entry) => ({
      ...entry, id: nextAdjustmentId++, value: (entry.value / 100).toFixed(2)
    })) ?? [],
  };
}

export function pricingPayload(draft: PricingDraft): ProductPricing {
  return {
    purchaseCostCents: Math.round(Number(draft.purchaseCost) * 100),
    excludedDefaults: draft.excludedDefaults,
    rbt12Cents: Math.round(Number(draft.rbt12) * 100),
    rbt12Overridden: draft.rbt12Overridden,
    adjustments: draft.adjustments.map(({ id: _id, name, value, ...entry }) =>
      ({ ...entry, name: name.trim(), value: Math.round(Number(value) * 100) })),
  };
}

export function salePriceCents({ purchaseCostCents, adjustments }: ProductPricing) {
  return adjustments.reduce((total, entry) =>
    total + (entry.direction === 'DISCOUNT' ? -1 : 1)
      * (entry.mode === 'FIXED' ? entry.value : Math.round(purchaseCostCents * entry.value / 10_000)), purchaseCostCents);
}

export function ProductPricingFields({ draft, onChange }: { draft: PricingDraft; onChange: (draft: PricingDraft) => void }) {
  const total = salePriceCents(pricingPayload(draft));

  const updateAdjustment = (id: number, patch: Partial<Adjustment>) => {
    onChange({ ...draft, adjustments: draft.adjustments.map((entry) =>
      entry.id === id ? { ...entry, ...patch, ...(entry.defaultKey ? { overridden: true } : {}) } : entry) });
  };

  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <legend className="px-1 text-sm font-bold text-slate-800">Composição do preço</legend>
      <label className="grid gap-1 text-xs font-semibold text-slate-700 sm:max-w-xs">
        Preço de compra (R$)
        <input type="number" step="0.01" min="0" max="21474836.47" required className={fieldClass}
          value={draft.purchaseCost} onChange={(event) => onChange({ ...draft, purchaseCost: event.target.value })} />
      </label>
      <label className="grid gap-1 text-xs font-semibold text-slate-700 sm:max-w-xs">
        RBT12 (R$) · informativo
        <input type="number" step="0.01" min="0" max="21474836.47" className={fieldClass}
          value={draft.rbt12} onChange={(event) => onChange({ ...draft, rbt12: event.target.value, rbt12Overridden: true })} />
      </label>
      {draft.adjustments.map((entry, index) => (
        <div key={entry.id} className="grid grid-cols-2 items-end gap-2 rounded-lg border border-slate-200 bg-white p-3">
          <label className="col-span-2 grid gap-1 text-xs font-semibold sm:col-span-1">
            Nome do valor
            <input required maxLength={100} placeholder="Ex.: Imposto" className={fieldClass} value={entry.name}
              onChange={(event) => updateAdjustment(entry.id, { name: event.target.value })} />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Operação
            <select className={fieldClass} value={entry.direction ?? 'ADD'}
              onChange={(event) => updateAdjustment(entry.id, { direction: event.target.value === 'DISCOUNT' ? 'DISCOUNT' : 'ADD' })}>
              <option value="ADD">Acréscimo</option>
              <option value="DISCOUNT">Desconto</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Tipo
            <select className={fieldClass} value={entry.mode}
              onChange={(event) => updateAdjustment(entry.id, { mode: event.target.value === 'PERCENT' ? 'PERCENT' : 'FIXED' })}>
              <option value="FIXED">Valor fixo</option>
              <option value="PERCENT">Porcentagem</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            {entry.mode === 'PERCENT' ? 'Valor (%)' : 'Valor (R$)'}
            <input type="number" step="0.01" min="0" max="21474836.47" required className={fieldClass} value={entry.value}
              onChange={(event) => updateAdjustment(entry.id, { value: event.target.value })} />
          </label>
          <button type="button" aria-label={`Remover valor ${index + 1}`}
            className="w-fit rounded-lg p-2 text-red-700 hover:bg-red-50"
            onClick={() => onChange({
              ...draft,
              excludedDefaults: entry.defaultKey ? [...draft.excludedDefaults, entry.defaultKey] : draft.excludedDefaults,
              adjustments: draft.adjustments.filter(({ id }) => id !== entry.id)
            })}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
      <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
        onClick={() => onChange({ ...draft, adjustments: [...draft.adjustments, { id: nextAdjustmentId++, name: '', mode: 'FIXED', value: '' }] })}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        Adicionar valor
      </button>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        <span className="text-sm font-bold text-slate-800">Preço de venda</span>
        <output aria-live="polite" className="text-lg font-bold text-indigo-700">{currency.format(total / 100)}</output>
      </div>
    </fieldset>
  );
}
