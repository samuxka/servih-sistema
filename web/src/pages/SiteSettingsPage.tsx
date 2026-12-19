import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import type { SiteSettings, SiteSlide } from '../types';

const blankSlide = (): SiteSlide => ({ image: '', titlePt: '', titleEn: '', descriptionPt: '', descriptionEn: '' });
const fieldClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800';

export function SiteSettingsPage() {
  const [settings, setSettings] = useState<SiteSettings>({ slides: [], faqs: [], stats: [], aboutPt: '', aboutEn: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    api.getSiteSettings().then(data => {
      if (active) { setSettings({ ...data, faqs: data.faqs || [], stats: data.stats || [] }); setLoaded(true); }
    }).catch(() => { if (active) setMessage('Não foi possível carregar as configurações.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const updateSlide = (index: number, patch: Partial<SiteSlide>) =>
    setSettings(prev => ({ ...prev, slides: prev.slides.map((s, i) => i === index ? { ...s, ...patch } : s) }));

  async function upload(index: number, file?: File) {
    if (!file) return;
    setBusy(true); setMessage('');
    try {
      const result = await api.uploadImage(file);
      updateSlide(index, { image: result.url });
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Falha no envio.'); }
    finally { setBusy(false); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      const result = await api.saveSiteSettings({ ...settings, aboutPt: settings.aboutPt || '', aboutEn: settings.aboutEn || '' });
      setSettings(result); setMessage('Configurações salvas.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Falha ao salvar.'); }
    finally { setBusy(false); }
  }

  if (loading) return <p className="p-6">Carregando configurações...</p>;
  return <form onSubmit={save} className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8">
    <h1 className="text-xl font-bold text-slate-800">Conteúdo da landing page</h1>
    {message && <p role="status" className="rounded-lg bg-slate-100 p-3 text-sm">{message}</p>}
    <fieldset disabled={busy || !loaded} className="space-y-5">
      <section className="space-y-4 rounded-xl border bg-white p-5">
        <h2 className="font-semibold">Carrossel principal</h2>
        <p className="text-sm text-slate-500">Adicione imagens e textos. Os slides aparecem na ordem abaixo.</p>
        {settings.slides.map((slide, i) => <div key={i} className="space-y-3 rounded-xl border border-slate-200 p-4">
          <div className="flex justify-between"><h3 className="font-semibold">Slide {i + 1}</h3>
            <button type="button" className="text-sm text-red-600" onClick={() => setSettings(p => ({ ...p, slides: p.slides.filter((_, n) => n !== i) }))}>Remover</button>
          </div>
          {slide.image && <img src={api.getImageUrl(slide.image)} alt="Prévia do slide" className="h-32 w-full rounded-lg object-cover" />}
          <label className="grid gap-1 text-sm">Enviar imagem
            <input type="file" accept="image/*" onChange={e => upload(i, e.target.files?.[0])} />
          </label>
          <label className="grid gap-1 text-sm">URL da imagem
            <input required value={slide.image} onChange={e => updateSlide(i, { image: e.target.value })} className={fieldClass} placeholder="https://..." />
          </label>
          {(['titlePt', 'titleEn', 'descriptionPt', 'descriptionEn'] as const).map((key, n) =>
            <label key={key} className="grid gap-1 text-sm">{['Título em português', 'Título em inglês', 'Descrição em português', 'Descrição em inglês'][n]}
              <textarea value={slide[key]} maxLength={2000} onChange={e => updateSlide(i, { [key]: e.target.value })} className={fieldClass} rows={n < 2 ? 1 : 3} />
            </label>)}
          <div className="flex gap-3 text-sm text-indigo-700">
            {i > 0 && <button type="button" onClick={() => setSettings(p => {
              const slides = [...p.slides]; [slides[i - 1], slides[i]] = [slides[i], slides[i - 1]]; return { ...p, slides };
            })}>Mover para cima</button>}
          </div>
        </div>)}
        <button type="button" disabled={settings.slides.length >= 12} onClick={() => setSettings(p => ({ ...p, slides: [...p.slides, blankSlide()] }))}
          className="rounded-lg bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">Adicionar slide</button>
      </section>
      <section className="space-y-3 rounded-xl border bg-white p-5">
        <h2 className="font-semibold">Texto sobre a empresa</h2>
        {(['aboutPt', 'aboutEn'] as const).map((key, i) => <label key={key} className="grid gap-1 text-sm">
          {i === 0 ? 'Português' : 'Inglês'}
          <textarea maxLength={2000} rows={4} value={settings[key] || ''} className={fieldClass}
            onChange={e => setSettings(p => ({ ...p, [key]: e.target.value }))} />
        </label>)}
      </section>
      <section className="space-y-4 rounded-xl border bg-white p-5">
        <h2 className="font-semibold">Indicadores da empresa</h2>
        {settings.stats.map((stat, i) => <div key={i} className="space-y-2 rounded-lg border p-3">
          <label className="grid gap-1 text-sm">Número
            <input type="number" min={0} max={1000000000} required className={fieldClass} value={stat.target}
              onChange={e => setSettings(p => ({ ...p, stats: p.stats.map((s, n) => n === i ? { ...s, target: Number(e.target.value) } : s) }))} />
          </label>
          {(['suffix', 'labelPt', 'labelEn'] as const).map((key, n) => <label key={key} className="grid gap-1 text-sm">
            {['Sufixo', 'Legenda em português', 'Legenda em inglês'][n]}
            <input className={fieldClass} maxLength={2000} value={stat[key]}
              onChange={e => setSettings(p => ({ ...p, stats: p.stats.map((s, j) => j === i ? { ...s, [key]: e.target.value } : s) }))} />
          </label>)}
          <button type="button" className="text-sm text-red-600" onClick={() => setSettings(p => ({ ...p, stats: p.stats.filter((_, n) => n !== i) }))}>Remover indicador</button>
        </div>)}
        <button type="button" disabled={settings.stats.length >= 12} className="text-sm font-semibold text-indigo-700"
          onClick={() => setSettings(p => ({ ...p, stats: [...p.stats, { target: 0, suffix: '', labelPt: '', labelEn: '' }] }))}>Adicionar indicador</button>
      </section>
      <section className="space-y-4 rounded-xl border bg-white p-5">
        <h2 className="font-semibold">Perguntas frequentes</h2>
        {settings.faqs.map((faq, i) => <div key={i} className="space-y-2 rounded-lg border p-3">
          {(['qPt', 'qEn', 'aPt', 'aEn'] as const).map((key, n) => <label key={key} className="grid gap-1 text-sm">
            {['Pergunta em português', 'Pergunta em inglês', 'Resposta em português', 'Resposta em inglês'][n]}
            <textarea className={fieldClass} maxLength={2000} value={faq[key]}
              onChange={e => setSettings(p => ({ ...p, faqs: p.faqs.map((f, j) => j === i ? { ...f, [key]: e.target.value } : f) }))} />
          </label>)}
          <button type="button" className="text-sm text-red-600" onClick={() => setSettings(p => ({ ...p, faqs: p.faqs.filter((_, n) => n !== i) }))}>Remover pergunta</button>
        </div>)}
        <button type="button" disabled={settings.faqs.length >= 30} className="text-sm font-semibold text-indigo-700"
          onClick={() => setSettings(p => ({ ...p, faqs: [...p.faqs, { id: Date.now(), qPt: '', qEn: '', aPt: '', aEn: '' }] }))}>Adicionar pergunta</button>
      </section>
      <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white">Salvar alterações</button>
    </fieldset>
  </form>;
}
