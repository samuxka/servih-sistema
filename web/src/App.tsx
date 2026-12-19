import React, { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Login } from './pages/Login';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { Dashboard } from './pages/Dashboard';
import { Employees } from './pages/Employees';
import { Products } from './pages/Products';
import { Clients } from './pages/Clients';
import { Sales } from './pages/Sales';
import { Finance } from './pages/Finance';
import { SiteSettingsPage } from './pages/SiteSettingsPage';

const MainLayout: React.FC = () => {
  const { user, loading, isAdmin } = useAuth();
  const [currentTab, setCurrentTab] = useState('dashboard');
  const mobileMenu = useRef<HTMLDialogElement>(null);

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

  if (!user) {
    return <Login />;
  }

  const tabTitles: Record<string, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Dashboard de Vendas',
      subtitle: 'Visão geral do faturamento e vendas recebidas do aplicativo móvel'
    },
    employees: {
      title: 'Controle de Funcionários',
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

  const activeTab = (currentTab === 'finance' || currentTab === 'site') && !isAdmin ? 'dashboard' : currentTab;
  const currentInfo = tabTitles[activeTab] || { title: 'Servih', subtitle: '' };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <div className="sticky top-0 hidden self-start md:block">
        <Sidebar currentTab={activeTab} setCurrentTab={setCurrentTab} />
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
        <Sidebar currentTab={activeTab} setCurrentTab={setCurrentTab} onClose={() => mobileMenu.current?.close()} />
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar title={currentInfo.title} subtitle={currentInfo.subtitle}
          onOpenNavigation={() => mobileMenu.current?.showModal()} />

        <main className="min-w-0 flex-1 pb-12">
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
      <MainLayout />
    </AuthProvider>
  );
}

export default App;
