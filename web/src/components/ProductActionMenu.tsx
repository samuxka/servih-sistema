import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Edit, EllipsisVertical, EyeOff, Tag, Trash2 } from 'lucide-react';
import type { Product } from '../types';

export type VisibilityChange = { hidePrice: boolean } | { active: boolean };

export function ProductActionMenu({ product, busy, onEdit, onDelete, onVisibilityChange }: {
  product: Product;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onVisibilityChange: (change: VisibilityChange) => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const direction = useRef<'first' | 'last'>('first');
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number } | null>(null);

  function open(focus: 'first' | 'last' = 'first') {
    const rect = button.current?.getBoundingClientRect();
    if (!rect) return;
    direction.current = focus;
    setPosition({
      left: Math.max(8, Math.min(rect.right - 208, window.innerWidth - 216)),
      ...(window.innerHeight - rect.bottom >= 184
        ? { top: rect.bottom + 5 }
        : { bottom: window.innerHeight - rect.top + 5 })
    });
  }

  function close(restoreFocus = false) {
    setPosition(null);
    if (restoreFocus) button.current?.focus();
  }

  useEffect(() => {
    if (!position) return;
    const items = menu.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
    if (items?.length) items[direction.current === 'first' ? 0 : items.length - 1].focus();

    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target) && !button.current?.contains(event.target)) {
        setPosition(null);
      }
    };
    const dismissOnMove = (event: Event) => {
      if (event.target instanceof Node && menu.current?.contains(event.target)) return;
      setPosition(null);
    };
    document.addEventListener('pointerdown', dismissOutside);
    window.addEventListener('scroll', dismissOnMove, true);
    window.addEventListener('resize', dismissOnMove);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      window.removeEventListener('scroll', dismissOnMove, true);
      window.removeEventListener('resize', dismissOnMove);
    };
  }, [position]);

  const itemClass = 'flex min-h-9 w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:bg-indigo-50 disabled:opacity-50';

  return <>
    <button ref={button} type="button" aria-label={`Ações de ${product.name}`} aria-haspopup="menu" aria-expanded={!!position} title="Ações"
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600"
      onClick={() => position ? close() : open()}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          open(event.key === 'ArrowUp' ? 'last' : 'first');
        }
      }}>
      <EllipsisVertical className="h-5 w-5" aria-hidden="true" />
    </button>
    {position && createPortal(
      <div ref={menu} role="menu" aria-label={`Ações de ${product.name}`} style={position}
        className="fixed z-40 w-52 max-h-[45dvh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== button.current) close();
        }}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault();
            close(true);
            return;
          }
          if (event.key === 'Tab') {
            close(true);
            return;
          }
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
          const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
          if (!items.length) return;
          event.preventDefault();
          const current = items.indexOf(document.activeElement as HTMLButtonElement);
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
            : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
          items[next].focus();
        }}>
        <button type="button" role="menuitem" className={itemClass} disabled={busy} onClick={() => { close(true); onEdit(); }}>
          <Edit className="h-4 w-4" aria-hidden="true" /> Editar
        </button>
        <button type="button" role="menuitemcheckbox" aria-checked={!!product.hidePrice} className={itemClass} disabled={busy}
          onClick={() => { onVisibilityChange({ hidePrice: !product.hidePrice }); close(true); }}>
          <Tag className="h-4 w-4" aria-hidden="true" /> Ocultar preço
          {product.hidePrice && <Check className="ml-auto h-4 w-4 text-emerald-700" aria-hidden="true" />}
        </button>
        <button type="button" role="menuitemcheckbox" aria-checked={!product.active} className={itemClass} disabled={busy}
          onClick={() => { onVisibilityChange({ active: !product.active }); close(true); }}>
          <EyeOff className="h-4 w-4" aria-hidden="true" /> Ocultar do catálogo
          {!product.active && <Check className="ml-auto h-4 w-4 text-emerald-700" aria-hidden="true" />}
        </button>
        <button type="button" role="menuitem" className={`${itemClass} text-red-700 hover:bg-red-50`} disabled={busy}
          onClick={() => { close(true); onDelete(); }}>
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Excluir
        </button>
      </div>, document.body
    )}
  </>;
}
