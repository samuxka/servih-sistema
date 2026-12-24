import React, { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { sellerPortal } from './services/portal';
import { SellerPortal } from './pages/SellerPortal';
import { Login } from './pages/Login';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { Dashboard } from './pages/Dashboard';
import { Employees } from './pages/Employees';
import { Products } from './pages/Products';
import { Clients } from './pages/Clients';
import { Sales } from './pages/Sales';
import { Finance } from './pages/Finance';
import { api } from './services/api';
import { SiteSettingsPage } from './pages/SiteSettingsPage';

const MainLayout: React.FC = () => {
  const { user, loading, isAdmin } = useAuth();
  const [currentTab, setCurrentTab] = useState('dashboard');
  const mobileMenu = useRef<HTMLDialogElement>(null);

  const [unreadSale, setUnreadSale] = useState(false);
  const [onlineSellers, setOnlineSellers] = useState<Awaited<ReturnType<typeof api.getOnlineSellers>> | null>(null);
  const visitedSales = useRef(false);

  useEffect(() => {
    visitedSales.current = currentTab === 'sales';
    if (visitedSales.current) setUnreadSale(false);
  }, [currentTab]);

  useEffect(() => {
    setUnreadSale(false);
    setOnlineSellers(null);
    if (!user || loading || !isAdmin) return;
    let active = true;
    let lastNumber: number | undefined;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      await Promise.allSettled([
        api.getLatestSaleNumber().then(({ number }) => {
          if (!active) return;
          if (lastNumber !== undefined && number > lastNumber && !visitedSales.current) setUnreadSale(true);
          lastNumber = Math.max(lastNumber ?? 0, number);
        }),
        api.getOnlineSellers().then((sellers) => {
          if (active) setOnlineSellers(sellers);
        }).catch(() => {
          if (active) setOnlineSellers(null);
        })
      ]);
      if (active) timer = setTimeout(refresh, 4000);
    }
    void refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [user, loading, isAdmin]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = () => {
      if (desktop.matches) mobileMenu.current?.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm font-semibold text-slate-400">Iniciando Servih Painel...</p>
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) return <Login />;

  const tabTitles: Record<string, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Dashboard de Vendas',
      subtitle: 'Visão geral do faturamento e vendas recebidas do aplicativo móvel'
    },
    employees: {
      title: 'Controle de Vendedores',
      subtitle: 'Cadastre e gerencie a equipe de vendas com permissão de acesso ao app'
    },
    products: {
      title: 'Catálogo de Produtos',
      subtitle: 'Gerenciamento de estoque, categorias e preços de produtos'
    },
    clients: {
      title: 'Base de Clientes',
      subtitle: 'Carteira de clientes cadastrados no sistema e no app'
    },
    sales: {
      title: 'Monitor de Vendas',
      subtitle: 'Histórico detalhado de vendas registradas pelo time'
    },
    site: { title: 'Configurações do site', subtitle: 'Edite os slides e textos da landing page' },
    finance: {
      title: 'Financeiro',
      subtitle: 'Acompanhe os recebimentos e pagamentos pendentes das vendas'
    }
  };

  const activeTab = currentTab;
  const currentInfo = tabTitles[activeTab] || { title: 'Servih', subtitle: '' };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <div className="sticky top-0 hidden self-start md:block">
        <Sidebar currentTab={activeTab} setCurrentTab={setCurrentTab} unreadSale={unreadSale} />
      </div>

      <dialog
        id="mobile-navigation"
        ref={mobileMenu}
        aria-label="Menu lateral"
        className="mobile-navigation fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-slate-950/60 md:hidden"
        onClick={(event) => {
          if (event.target === event.currentTarget) mobileMenu.current?.close();
        }}
      >
        <Sidebar currentTab={activeTab} setCurrentTab={setCurrentTab} unreadSale={unreadSale} onClose={() => mobileMenu.current?.close()} />
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar title={currentInfo.title} subtitle={currentInfo.subtitle}
          onOpenNavigation={() => mobileMenu.current?.showModal()} />

        <main className="min-w-0 flex-1 pb-12">
          {isAdmin && (activeTab === 'dashboard' || activeTab === 'employees') && (
            <section aria-label="Vendedores online" className="mx-4 mt-4 rounded-xl border border-slate-200 bg-white p-4 sm:mx-6 lg:mx-8">
              <h2 className="text-sm font-bold text-slate-800">
                {onlineSellers ? `${onlineSellers.length} ${onlineSellers.length === 1 ? 'vendedor online' : 'vendedores online'}` : 'Presença indisponível'}
              </h2>
              {!!onlineSellers?.length && (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {onlineSellers.map((seller) => (
                    <li key={seller.id} className="rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-800">{seller.name}</li>
                  ))}
                </ul>
              )}
            </section>
          )}
          {activeTab === 'dashboard' && <Dashboard onNavigateToTab={setCurrentTab} />}
          {currentTab === 'employees' && <Employees />}
          {currentTab === 'products' && <Products />}
          {currentTab === 'clients' && <Clients />}
          {currentTab === 'sales' && <Sales />}
          {activeTab === 'finance' && <Finance />}
          {activeTab === 'site' && <SiteSettingsPage />}
        </main>
      </div>
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      {sellerPortal ? <SellerPortal /> : <MainLayout />}
    </AuthProvider>
  );
}

export default App;
