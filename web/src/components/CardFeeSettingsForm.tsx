import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../services/api';
import type { CardFeeSettings } from '../types';

const fieldClass = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm sm:max-w-xs';

export function CardFeeSettingsForm() {
  const [mode, setMode] = useState<CardFeeSettings['mode']>('NONE');
  const [value, setValue] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.getCardFee().then((settings) => {
      if (!active) return;
      setMode(settings.mode);
      setValue(settings.mode === 'NONE' ? '' : (settings.value / 100).toFixed(2));
      setLoaded(true);
    }).catch(() => {
      if (active) setError('Não foi possível carregar a taxa de cartão.');
    });
    return () => { active = false; };
  }, [attempt]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      await api.updateCardFee({ mode, value: mode === 'NONE' ? 0 : Math.round(Number(value) * 100) });
      setSaved(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
      <div>
        <h2 className="font-bold text-slate-900">Taxa de cartão</h2>
        <p className="mt-1 text-sm text-slate-600">Acrescentada uma vez ao total de cada novo pedido pago com cartão de crédito ou débito.</p>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!loaded && !error && <p role="status" className="text-sm text-slate-600">Carregando configuração…</p>}
      {!loaded && error && (
        <button type="button" className="font-semibold text-indigo-700" onClick={() => {
          setError('');
          setAttempt((value) => value + 1);
        }}>Tentar novamente</button>
      )}
      {loaded && (
        <form onSubmit={save} className="space-y-4">
          <label className="grid gap-1 text-sm font-medium">
            Forma de cálculo
            <select className={fieldClass} value={mode} disabled={saving} onChange={(event) => {
              setMode(event.target.value as CardFeeSettings['mode']);
              setValue('');
              setSaved(false);
            }}>
              <option value="NONE">Sem taxa</option>
              <option value="FIXED">Valor fixo</option>
              <option value="PERCENT">Porcentagem</option>
            </select>
          </label>
          {mode !== 'NONE' && (
            <label className="grid gap-1 text-sm font-medium">
              {mode === 'FIXED' ? 'Taxa por pedido (R$)' : 'Taxa sobre o subtotal (%)'}
              <input type="number" step="0.01" min="0" max="21474836.47" required className={fieldClass}
                value={value} disabled={saving} onChange={(event) => {
                  setValue(event.target.value);
                  setSaved(false);
                }} />
            </label>
          )}
          <button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {saving ? 'Salvando…' : 'Salvar configuração'}
          </button>
          {saved && <p role="status" className="text-sm text-emerald-700">Configuração salva.</p>}
        </form>
      )}
    </section>
  );
}
