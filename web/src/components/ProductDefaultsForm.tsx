import { useEffect, useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { api } from '../services/api';
import type { ProductAdjustment } from '../types';

type Field = Omit<ProductAdjustment, 'value' | 'defaultKey'> & { defaultKey: string; input: string };
const standard = [
  ['simples', 'Simples Nacional · alíquota'],
  ['card', 'Taxa de cartão'],
  ['expenses', 'Despesas adicionais'],
  ['markup', 'Markup'],
  ['commission', 'Comissão do vendedor']
] as const;
const fieldClass = 'min-w-0 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';
let nextField = 0;

export function ProductDefaultsForm() {
  const [fields, setFields] = useState<Field[]>();
  const [rbt12, setRbt12] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    api.getProductDefaults().then((data) => {
      if (!active) return;
      const current = new Map(data.adjustments.map((entry) => [entry.defaultKey, entry]));
      const basic: Field[] = standard.map(([defaultKey, name]) => ({
        defaultKey, name, mode: current.get(defaultKey)?.mode ?? 'PERCENT',
        direction: 'ADD', input: current.has(defaultKey) ? String(current.get(defaultKey)!.value / 100) : '',
      }));
      setFields([...basic, ...data.adjustments.filter((entry) =>
        entry.defaultKey && !standard.some(([key]) => key === entry.defaultKey)
      ).map(({ value, ...entry }) => ({ ...entry, defaultKey: entry.defaultKey!, input: String(value / 100) }))]);
      setRbt12(data.rbt12Cents ? String(data.rbt12Cents / 100) : '');
    }).catch(() => { if (active) setError('Não foi possível carregar os padrões de preço.'); });
    return () => { active = false; };
  }, []);

  const update = (key: string, patch: Partial<Field>) => {
    setFields((rows) => rows?.map((row) => row.defaultKey === key ? { ...row, ...patch } : row));
    setMessage('');
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!fields || saving) return;
    if (!window.confirm('Aplicar os padrões e recalcular os preços de venda dos produtos com preço de compra cadastrado?')) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const result = await api.updateProductDefaults({
        rbt12Cents: Math.round(Number(rbt12) * 100),
        adjustments: fields.filter(({ input }) => input !== '').map(({ input, ...entry }) => ({
          ...entry, value: Math.round(Number(input) * 100)
        })),
      });
      setMessage(`${result.updated} produtos atualizados. ${result.skipped} produtos sem composição válida foram mantidos.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível aplicar os padrões.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
      <div>
        <h2 className="font-bold text-slate-900">Padrões de preço dos produtos</h2>
        <p className="mt-1 text-sm text-slate-600">Percentuais incidem sobre o preço de compra. Alterações individuais são preservadas.</p>
        <p className="mt-1 text-xs text-slate-600">Taxa de cartão e comissão aqui compõem o preço do produto. O adicional na cobrança e a comissão por funcionário têm configuração própria.</p>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!fields && !error && <p role="status" className="text-sm text-slate-600">Carregando padrões…</p>}
      {fields && (
        <form onSubmit={save} className="space-y-4">
          <fieldset disabled={saving} className="space-y-4">
            <label className="grid gap-1 text-sm font-medium sm:max-w-xs">
              RBT12 (R$) · informativo
              <input className={fieldClass} type="number" step="0.01" min="0" max="21474836.47"
                value={rbt12} onChange={(event) => { setRbt12(event.target.value); setMessage(''); }} />
            </label>
            <div className="grid gap-3 lg:grid-cols-2">
              {fields.map((field) => {
                const custom = !standard.some(([key]) => key === field.defaultKey);
                return (
                  <div key={field.defaultKey} className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    {custom ? (
                      <>
                        <label className="col-span-2 grid gap-1 text-xs font-semibold">Nome
                          <input className={fieldClass} required maxLength={100} value={field.name}
                            onChange={(event) => update(field.defaultKey, { name: event.target.value })} />
                        </label>
                        <label className="col-span-2 grid gap-1 text-xs font-semibold">Operação
                          <select className={fieldClass} value={field.direction} onChange={(event) =>
                            update(field.defaultKey, { direction: event.target.value === 'DISCOUNT' ? 'DISCOUNT' : 'ADD' })}>
                            <option value="ADD">Acréscimo</option><option value="DISCOUNT">Desconto</option>
                          </select>
                        </label>
                      </>
                    ) : <p className="col-span-2 text-sm font-semibold text-slate-800">{field.name}</p>}
                    <label className="grid gap-1 text-xs font-semibold">Tipo
                      <select className={fieldClass} value={field.mode} disabled={field.defaultKey === 'simples'}
                        onChange={(event) => update(field.defaultKey, { mode: event.target.value === 'FIXED' ? 'FIXED' : 'PERCENT' })}>
                        <option value="PERCENT">Porcentagem</option><option value="FIXED">Valor fixo</option>
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-semibold">{field.mode === 'FIXED' ? 'Valor (R$)' : 'Valor (%)'}
                      <input className={fieldClass} type="number" step="0.01" min="0" max="21474836.47" required={custom}
                        value={field.input} onChange={(event) => update(field.defaultKey, { input: event.target.value })} />
                    </label>
                    {custom && <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-red-700"
                      onClick={() => { setFields(fields.filter((row) => row.defaultKey !== field.defaultKey)); setMessage(''); }}>
                      <X className="h-4 w-4" aria-hidden="true" /> Remover
                    </button>}
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700"
                onClick={() => {
                  setFields([...fields, { defaultKey: `custom-${Date.now()}-${nextField++}`, name: '', mode: 'FIXED', direction: 'ADD', input: '' }]);
                  setMessage('');
                }}><Plus className="h-4 w-4" aria-hidden="true" /> Adicionar ajuste</button>
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? 'Aplicando…' : 'Salvar e aplicar aos produtos'}
              </button>
            </div>
          </fieldset>
          {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
        </form>
      )}
    </section>
  );
}
