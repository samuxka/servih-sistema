import React, { useId, useState } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Package, 
  UserCheck, 
  ShoppingCart, 
  LogOut,
  Wallet,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Globe
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  unreadSale: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, setCurrentTab, unreadSale, onClose }) => {
  const { user, logout, isAdmin } = useAuth();
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 1023px)').matches && !onClose);
  const navigationId = useId();
  const ToggleIcon = onClose ? X : collapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = onClose ? 'Fechar menu lateral' : collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral';
  const labelTransition = `motion-safe:transition-[opacity,transform] motion-safe:duration-200 ${
    collapsed ? '-translate-x-2 opacity-0' : 'translate-x-0 opacity-100 motion-safe:delay-75'
  }`;

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'employees', label: 'Vendedores', icon: Users },
    { id: 'products', label: 'Produtos', icon: Package },
    { id: 'clients', label: 'Clientes', icon: UserCheck },
    { id: 'sales', label: 'Vendas & Pedidos', icon: ShoppingCart },
  ];

  if (isAdmin) {
    menuItems.push({ id: 'site', label: 'Site', icon: Globe });
    menuItems.push({ id: 'finance', label: 'Financeiro', icon: Wallet });
  }

  return (
    <aside className={`flex h-dvh max-w-[85vw] flex-col overflow-hidden border-r border-slate-800 bg-slate-900 text-slate-300 motion-safe:transition-[width] motion-safe:duration-300 motion-safe:ease-in-out ${collapsed ? 'w-16' : 'w-64'}`}>
      {/* Brand Header */}
      <div className={`h-[85px] shrink-0 border-b border-slate-800 flex items-center ${collapsed ? 'justify-center' : 'justify-between px-6'}`}>
        {!collapsed && (
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold">
              <img src="/servih-logo.png" alt="" className="h-full w-full rounded-lg bg-white object-contain" />
            </div>
            <div>
              <h1 className="font-bold text-base text-white tracking-wider">SERVIH</h1>
              <p className="text-[11px] text-slate-400 font-medium">Gestão & Vendas</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={onClose ?? (() => setCollapsed((value) => !value))}
          aria-expanded={onClose ? undefined : !collapsed}
          aria-controls={onClose ? undefined : navigationId}
          aria-label={toggleLabel}
          title={toggleLabel}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400"
        >
          <ToggleIcon className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav id={navigationId} aria-label="Menu principal" className="min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        <div aria-hidden={collapsed} className={`whitespace-nowrap px-3 pb-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider ${labelTransition}`}>
          Menu Principal
        </div>
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setCurrentTab(item.id);
                onClose?.();
              }}
              aria-current={isActive ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
              className={`relative flex min-h-11 w-full items-center gap-3 overflow-hidden whitespace-nowrap rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-600 text-white font-semibold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className={labelTransition}>{item.label}</span>
              {item.id === 'sales' && unreadSale && (
                <span className={`h-2 w-2 shrink-0 rounded-full bg-rose-400 ${collapsed ? 'absolute right-2 top-2' : 'ml-auto'}`}>
                  <span className="sr-only">Nova venda</span>
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User profile & Logout */}
      <div className={`border-t border-slate-800 bg-slate-900 ${collapsed ? 'p-3' : 'p-4'}`}>
        {!collapsed && (
          <div className="flex items-center gap-3 px-2 py-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-white font-bold text-xs">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user?.name || 'Usuário'}</p>
              <p className="text-[10px] text-slate-400 truncate uppercase">{isAdmin ? 'Administrador' : 'Vendedor'}</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          title={collapsed ? 'Sair da conta' : undefined}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold text-red-400 hover:text-white hover:bg-red-600 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className={collapsed ? 'sr-only' : undefined}>Sair da conta</span>
        </button>
      </div>
    </aside>
  );
};
