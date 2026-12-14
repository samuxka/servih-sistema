import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../services/api';
import type { EmployeeReport, User } from '../types';
import { Modal } from './Modal';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const formatCents = (cents: number) => money.format(cents / 100);

export function EmployeeReportModal({ employee, onClose }: { employee: User; onClose: () => void }) {
  const [report, setReport] = useState<EmployeeReport>();
  const [rate, setRate] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api.getEmployeeReport(employee.id).then((value) => {
      if (!active) return;
      setReport(value);
      setRate(value.commissionBps == null ? '' : (value.commissionBps / 100).toFixed(2));
    }).catch((failure: Error) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [employee.id]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.updateEmployeeCommission(employee.id, rate === '' ? null : Math.round(Number(rate) * 100));
      setReport(await api.getEmployeeReport(employee.id));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen title={`Relatório de ${employee.name}`} onClose={() => { if (!saving) onClose(); }}>
      {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
      {!report && !error && <p role="status" className="text-sm text-slate-600">Carregando relatório…</p>}
      {report && (
        <div className="space-y-5">
          <p className="text-sm text-slate-600">Vendas concluídas em todo o período.</p>
          <dl className="grid gap-3 sm:grid-cols-2">
            {([
              ['Total de vendas', formatCents(report.totalCents)],
              ['À vista (dinheiro)', formatCents(report.payments.cash)],
              ['Cartão (crédito e débito)', formatCents(report.payments.card)],
              ['Pix', formatCents(report.payments.pix)],
              ...(report.payments.other ? [['Outras formas', formatCents(report.payments.other)]] : []),
              ['Clientes cadastrados', report.clients],
              ['Comissão estimada', report.commissionCents == null ? 'Sem taxa definida' : formatCents(report.commissionCents)],
            ] as const).map(([label, value]) => (
              <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <dt className="text-xs font-semibold text-slate-600">{label}</dt>
                <dd className="mt-1 text-base font-bold text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-slate-600">A contagem de clientes inclui cadastros feitos com autoria registrada.</p>
          <form onSubmit={save} className="space-y-3 border-t border-slate-200 pt-4">
            <label className="grid gap-1 text-sm font-medium">
              Comissão (%)
              <input type="number" step="0.01" min="0" max="100" value={rate} disabled={saving}
                onChange={(event) => setRate(event.target.value)}
                className="max-w-40 rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <p className="text-xs text-slate-600">A taxa atual incide sobre {formatCents(report.commissionBaseCents)} em vendas concluídas, descontadas as taxas de cartão.</p>
            <button type="submit" disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? 'Salvando…' : 'Salvar comissão'}
            </button>
          </form>
        </div>
      )}
    </Modal>
  );
}
