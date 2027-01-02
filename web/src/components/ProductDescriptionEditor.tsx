import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Bold, Heading2, Italic, Link as LinkIcon, List, ListOrdered, Quote } from 'lucide-react';
import Markdown from 'react-markdown';

interface ProductDescriptionEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function ProductDescriptionEditor({ value, onChange, disabled }: ProductDescriptionEditorProps) {
  const id = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);

  function replaceText(start: number, end: number, text: string, selectionStart: number, selectionEnd: number) {
    const field = textarea.current;
    if (!field) return;
    flushSync(() => onChange(value.slice(0, start) + text + value.slice(end)));
    field.focus({ preventScroll: true });
    field.setSelectionRange(start + selectionStart, start + selectionEnd);
  }

  function wrapSelection(marker: string) {
    const field = textarea.current;
    if (!field) return;
    const { selectionStart, selectionEnd } = field;
    const selection = value.slice(selectionStart, selectionEnd);
    const text = selection.trim();

    if (text) {
      const start = selectionStart + selection.indexOf(text);
      const end = start + text.length;
      replaceText(start, end, marker + text + marker, marker.length, marker.length + text.length);
    } else {
      replaceText(selectionEnd, selectionEnd, marker + marker, marker.length, marker.length);
    }
  }

  function prefixLines(prefix: (index: number) => string) {
    const field = textarea.current;
    if (!field) return;
    const { selectionStart, selectionEnd } = field;
    const start = value.slice(0, selectionStart).lastIndexOf('\n') + 1;
    const searchFrom = selectionEnd > selectionStart && value[selectionEnd - 1] === '\n'
      ? selectionEnd - 1
      : selectionEnd;
    const nextBreak = value.indexOf('\n', searchFrom);
    const end = nextBreak === -1 ? value.length : nextBreak;
    const text = value.slice(start, end).split('\n').map((line, index) => prefix(index) + line).join('\n');
    const keepSelection = selectionStart !== selectionEnd;
    const cursor = selectionStart - start + prefix(0).length;
    replaceText(start, end, text, keepSelection ? 0 : cursor, keepSelection ? text.length : cursor);
  }

  function insertLink() {
    const field = textarea.current;
    if (!field) return;
    const { selectionStart, selectionEnd } = field;
    const selection = value.slice(selectionStart, selectionEnd);
    const text = selection.trim();
    const label = text || 'Texto do link';
    const start = text ? selectionStart + selection.indexOf(text) : selectionEnd;
    const url = 'https://exemplo.com';
    const linkStart = label.length + 3;
    replaceText(start, start + text.length, `[${label}](${url})`, linkStart, linkStart + url.length);
  }

  const tools = [
    { label: 'Negrito', icon: Bold, apply: () => wrapSelection('**') },
    { label: 'Itálico', icon: Italic, apply: () => wrapSelection('*') },
    { label: 'Título', icon: Heading2, apply: () => prefixLines(() => '## ') },
    { label: 'Lista com marcadores', icon: List, apply: () => prefixLines(() => '- ') },
    { label: 'Lista numerada', icon: ListOrdered, apply: () => prefixLines((index) => `${index + 1}. `) },
    { label: 'Citação', icon: Quote, apply: () => prefixLines(() => '> ') },
    { label: 'Inserir link', icon: LinkIcon, apply: insertLink },
  ];

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-slate-700">
        Descrição do Produto
      </label>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-indigo-400">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 p-1.5">
          <div role="group" aria-label="Formatação Markdown" className="flex flex-wrap items-center gap-0.5">
            {tools.map(({ label, icon: Icon, apply }) => (
              <button
                key={label}
                type="button"
                title={label}
                aria-label={label}
                disabled={preview || disabled}
                onMouseDown={(event) => event.preventDefault()}
                onClick={apply}
                className="grid size-8 place-items-center rounded-lg text-slate-600 hover:bg-indigo-100 hover:text-indigo-700 focus-visible:outline-indigo-600 disabled:opacity-40"
              >
                <Icon size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div role="group" aria-label="Modo da descrição" className="inline-flex rounded-lg bg-slate-200/70 p-0.5">
            {['Editar', 'Prévia'].map((label, index) => {
              const showPreview = index === 1;
              const active = showPreview === preview;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPreview(showPreview)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold focus-visible:outline-indigo-600 ${active ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-indigo-700'}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div hidden={preview}>
          <textarea
            ref={textarea}
            id={id}
            rows={5}
            value={value}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if ((!event.ctrlKey && !event.metaKey) || event.altKey || event.shiftKey) return;
              const key = event.key.toLowerCase();
              if (key !== 'b' && key !== 'i') return;
              event.preventDefault();
              wrapSelection(key === 'b' ? '**' : '*');
            }}
            spellCheck
            placeholder="Descreva detalhes, especificações técnicas e garantia em Markdown."
            className="block min-h-32 w-full resize-y px-3.5 py-3 font-mono text-sm leading-relaxed text-slate-800 focus:outline-none disabled:bg-slate-50"
          />
        </div>

        {preview && (
          <div role="region" aria-label="Prévia da descrição" className="product-description-preview min-h-32 break-words px-3.5 py-3 text-sm leading-relaxed text-slate-800">
            {value.trim() ? (
              <Markdown
                skipHtml
                components={{
                  a: ({ href, children }) => href
                    ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
                    : <span>{children}</span>,
                  img: ({ alt }) => alt ? <span>{alt}</span> : null,
                }}
              >
                {value}
              </Markdown>
            ) : <p className="text-slate-500">A descrição está vazia.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
