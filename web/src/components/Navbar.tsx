import React from 'react';
import { Menu, RefreshCw, Smartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  title: string;
  subtitle?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onOpenNavigation: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ title, subtitle, onRefresh, isRefreshing, onOpenNavigation }) => {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-10 flex min-h-16 items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:gap-4 sm:px-5 lg:px-8">
      <button type="button" aria-label="Abrir menu lateral" aria-haspopup="dialog" aria-controls="mobile-navigation"
        onClick={onOpenNavigation} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 md:hidden">
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-bold text-slate-800 sm:text-xl">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>

      <div className="flex shrink-0 items-center gap-2 lg:gap-4">
        {onRefresh && (
          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-300 transition-colors disabled:opacity-50"
            title="Atualizar dados"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-600' : ''}`} />
            <span>Atualizar</span>
          </button>
        )}

        <div className="hidden items-center gap-2 bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 xl:flex">
          <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
          <Smartphone className="w-3.5 h-3.5 text-slate-500" />
          <span>App Mobile Conectado</span>
        </div>

        <div className="hidden h-5 w-px bg-slate-200 xl:block"></div>

        <div className="flex items-center gap-3">
          <div className="hidden max-w-36 text-right lg:block">
            <p className="text-xs font-bold text-slate-800">{user?.name}</p>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">{user?.role}</p>
          </div>
          <div title={user?.name} className="w-8 h-8 rounded-lg bg-slate-200 text-slate-700 font-bold flex items-center justify-center text-xs border border-slate-300">
            {user?.name?.charAt(0) || 'A'}
          </div>
        </div>
      </div>
    </header>
  );
};
