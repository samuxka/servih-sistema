import { useState, type FormEvent } from 'react';
import { api } from '../services/api';
import type { Sale } from '../types';

export function AffiliateContacts() {
  const [contacts, setContacts] = useState<Awaited<ReturnType<typeof api.getAffiliateContacts>>>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function load() {
    setBusy(true);
    setMessage('');
    try {
      const entries = await api.getAffiliateContacts();
      setContacts(entries);
      if (!entries.length) setMessage('Ainda não há indicações registradas.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível carregar as indicações.');
    } finally {
      setBusy(false);
    }
  }

  return <details onToggle={event => { if (event.currentTarget.open) void load(); }}
    className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
    <summary className="cursor-pointer font-semibold">Indicações recentes pelo WhatsApp</summary>
    <p className="mt-2 text-xs text-slate-600">Confirme o código na mensagem do cliente antes de vincular a indicação ao pedido.</p>
    <button type="button" onClick={load} disabled={busy} className="my-2 text-xs font-semibold text-indigo-700">
      {busy ? 'Carregando…' : 'Atualizar indicações'}
    </button>
    {message && <p role="status">{message}</p>}
    {contacts.length > 0 && <ul className="max-h-80 divide-y overflow-auto">
      {contacts.map(contact => <li key={contact.id} className="flex flex-wrap gap-x-4 gap-y-1 py-2 text-xs">
        <strong>{contact.sellerName}</strong>
        <span>{new Date(contact.createdAt).toLocaleString('pt-BR')}</span>
        <code className="break-all">{contact.id}</code>
        <span>{contact.saleId ? 'Vinculado' : 'Sem venda vinculada'}</span>
      </li>)}
    </ul>}
  </details>;
}

export function AffiliateSaleForm({ sale, onSaved }: {
  sale: Sale;
  onSaved: (result: Pick<Sale, 'affiliateContactId' | 'affiliateSellerName'>) => void;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      onSaved(await api.attributeAffiliateSale(sale.id, code));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível vincular a indicação.');
    } finally {
      setBusy(false);
    }
  }

  if (sale.affiliateContactId) return <div className="rounded-xl bg-indigo-50 p-4 text-sm">
    <p>Comissão atribuída a <strong>{sale.affiliateSellerName}</strong></p>
    <p className="break-all text-xs text-slate-600">Código {sale.affiliateContactId}</p>
  </div>;

  if (sale.status === 'CANCELLED') return null;
  return <form onSubmit={save} className="space-y-2 rounded-xl border border-slate-200 p-4">
    <label className="block text-sm font-semibold">Código de indicação do WhatsApp
      <input value={code} onChange={event => setCode(event.target.value)} required maxLength={60}
        placeholder="Cole o código enviado pelo cliente"
        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" />
    </label>
    <button type="submit" disabled={busy} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
      Vincular indicação
    </button>
    {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
  </form>;
}
