import { useState } from 'react';
import { Link } from 'lucide-react';
import { api } from '../services/api';

export function AffiliateLink({ sellerId }: { sellerId?: string }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function copy() {
    setBusy(true);
    setMessage('');
    try {
      const result = await api.getAffiliateLink(sellerId);
      setUrl(result.url);
      try {
        await navigator.clipboard.writeText(result.url);
        setMessage('Link copiado.');
      } catch {
        setMessage('Selecione o endereço abaixo para copiar.');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível gerar o link.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-1">
    <button type="button" onClick={copy} disabled={busy}
      className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50">
      <Link size={14} aria-hidden="true" /> {sellerId ? 'Link de afiliado' : 'Copiar meu link de afiliado'}
    </button>
    {message && <p role="status" className="max-w-56 whitespace-normal text-xs text-slate-600">{message}</p>}
    {url && <input readOnly aria-label="Endereço de afiliado" value={url} onFocus={event => event.target.select()}
      className="block w-full max-w-56 rounded border px-2 py-1 text-xs text-slate-700" />}
  </div>;
}
