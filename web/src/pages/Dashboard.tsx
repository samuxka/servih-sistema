import React, { useState, useEffect, useRef } from 'react';
import { 
  DollarSign, 
  ShoppingBag, 
  Users, 
  Package, 
  AlertTriangle, 
  Clock, 
  CheckCircle2,
  ArrowUpRight,
  Landmark,
  Boxes
} from 'lucide-react';
import { api } from '../services/api';
import { DashboardStats, Sale } from '../types';
import { StatCard } from '../components/StatCard';
import { MonthlySalesChart } from '../components/MonthlySalesChart';
import { InventoryAdjustmentCards } from '../components/InventoryAdjustmentCards';

interface DashboardProps {
  onNavigateToTab: (tab: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigateToTab }) => {
  const [data, setData] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [newSaleAlert, setNewSaleAlert] = useState<Sale | null>(null);
  const previousSalesCountRef = useRef<number | null>(null);

  const fetchDashboardData = async (isManual = false) => {
    try {
      if (isManual) setIsRefreshing(true);
      const res = await api.getDashboardStats();

      // Checa se houve uma nova venda registrada desde a última checagem
      if (
        previousSalesCountRef.current !== null && 
        res.summary.totalSalesCount > previousSalesCountRef.current &&
        res.recentSales.length > 0
      ) {
        const latest = res.recentSales[0];
        setNewSaleAlert(latest);
        setTimeout(() => setNewSaleAlert(null), 8000);
      }

      previousSalesCountRef.current = res.summary.totalSalesCount;
      setData(res);
    } catch (err) {
      console.error('Erro ao carregar dados do dashboard:', err);
    } finally {
      setLoading(false);
      if (isManual) setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();

    // Auto-refresh a cada 5 segundos
    const interval = setInterval(() => {
      fetchDashboardData();
    }, 5000);

    return () => clearInterval(interval);
  }, []);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' de ' + d.toLocaleDateString('pt-BR');
  };

  if (loading && !data) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs font-semibold text-slate-500">Carregando painel de controle...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-6 max-w-7xl mx-auto">
      {/* Toast Alert de Nova Venda Recebida pelo App */}
      {newSaleAlert && (
        <div className="bg-emerald-700 text-white p-4 rounded-lg border border-emerald-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-emerald-800 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="font-bold text-sm">Nova Venda Recebida do App Mobile</p>
              <p className="text-xs text-emerald-100">
                Vendedor: <strong>{newSaleAlert.employee.name}</strong> | Cliente: <strong>{newSaleAlert.client.name}</strong> | Total: <strong>{formatCurrency(newSaleAlert.totalAmount)}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateToTab('sales')}
            className="px-3 py-1.5 bg-white text-emerald-800 text-xs font-bold rounded hover:bg-slate-100 transition-colors"
          >
            Ver Venda
          </button>
        </div>
      )}

      {/* Top Banner de Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-lg border border-slate-200">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Painel Geral de Vendas & Operação</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitorando as vendas enviadas pelo aplicativo dos funcionários
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
            <span>Atualização ao vivo (5s)</span>
          </div>
          <button
            onClick={() => fetchDashboardData(true)}
            disabled={isRefreshing}
            className="px-3 py-1.5 bg-slate-900 text-white text-xs font-bold rounded hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            {isRefreshing ? 'Sincronizando...' : 'Sincronizar Agora'}
          </button>
        </div>
      </div>

      {/* Cards de Métricas Principais */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Saldo em caixa"
          value={data?.summary.cashBalance == null ? '—' : formatCurrency(data.summary.cashBalance)}
          subtitle="Recebimentos e entradas menos saídas"
          icon={Landmark}
          color="emerald"
        />
        <StatCard
          title="Faturamento potencial do estoque"
          value={data?.summary.inventoryValue == null ? '—' : formatCurrency(data.summary.inventoryValue)}
          subtitle="Quantidade disponível × preço de venda"
          icon={Boxes}
          color="purple"
        />
        <StatCard
          title="Valor investido no estoque"
          value={data?.summary.inventoryCost == null ? '—' : formatCurrency(data.summary.inventoryCost)}
          subtitle={data?.summary.inventoryMissingCost
            ? `Subtotal · ${data.summary.inventoryMissingCost} produtos sem preço de compra`
            : 'Quantidade disponível × preço de compra'}
          icon={Boxes}
          color="blue"
        />
        <StatCard
          title="Faturamento Hoje"
          value={formatCurrency(data?.summary.revenueToday || 0)}
          subtitle={`${data?.summary.countSalesToday || 0} vendas realizadas hoje`}
          icon={DollarSign}
          color="emerald"
        />

        <StatCard
          title="Total de Vendas"
          value={data?.summary.totalSalesCount || 0}
          subtitle={`Total acumulado: ${formatCurrency(data?.summary.totalRevenue || 0)}`}
          icon={ShoppingBag}
          color="indigo"
        />

        <StatCard
          title="Clientes na Base"
          value={data?.summary.totalClients || 0}
          subtitle="Clientes cadastrados no sistema"
          icon={Users}
          color="blue"
        />

        <StatCard
          title="Produtos Ativos"
          value={data?.summary.totalProducts || 0}
          subtitle="Itens disponíveis no catálogo"
          icon={Package}
          color="purple"
        />
      </div>

      <InventoryAdjustmentCards adjustments={data?.summary.inventoryAdjustments} />
      {data?.monthlySales && <MonthlySalesChart months={data.monthlySales} />}

      {/* Grid de Seções: Vendas Recentes & Estoque Baixo */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Vendas Recentes (2 colunas) */}
        <div className="min-w-0 xl:col-span-2 bg-white rounded-lg p-5 border border-slate-200 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" />
                <span>Últimas Vendas Recebidas</span>
              </h2>
              <p className="text-xs text-slate-500">Vendas registradas diretamente pelos funcionários no app</p>
            </div>
            <button
              onClick={() => onNavigateToTab('sales')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
            >
              <span>Ver todas</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {(!data?.recentSales || data.recentSales.length === 0) ? (
            <div className="py-12 text-center text-slate-400 text-xs font-medium">
              Nenhuma venda registrada ainda. Faça uma venda pelo app mobile para visualizar aqui.
            </div>
          ) : (
            <div className="space-y-2 flex-1 overflow-y-auto">
              {data.recentSales.map((sale) => (
                <div
                  key={sale.id}
                  className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded bg-white border border-slate-300 flex items-center justify-center font-bold text-xs text-slate-700">
                      #{sale.saleNumber}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-slate-900">{sale.client.name}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700 uppercase">
                          {sale.paymentMethod}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Vendido por <strong className="text-slate-700">{sale.employee.name}</strong> • {formatDate(sale.createdAt)}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {sale.items.length} {sale.items.length === 1 ? 'item' : 'itens'} ({sale.items.map(i => i.product?.name).filter(Boolean).slice(0, 2).join(', ')}{sale.items.length > 2 ? '...' : ''})
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-emerald-700">{formatCurrency(sale.totalAmount)}</p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded mt-1 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Concluída</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Alerta de Estoque Crítico (1 coluna) */}
        <div className="bg-white rounded-lg p-5 border border-slate-200 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Estoque Crítico</span>
              </h2>
              <p className="text-xs text-slate-500">Produtos com 5 ou menos unidades</p>
            </div>
            <button
              onClick={() => onNavigateToTab('products')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Gerenciar
            </button>
          </div>

          {(!data?.lowStockProducts || data.lowStockProducts.length === 0) ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              Todos os produtos estão com níveis adequados de estoque.
            </div>
          ) : (
            <div className="space-y-2 flex-1 overflow-y-auto">
              {data.lowStockProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-between"
                >
                  <div className="min-w-0 pr-3">
                    <p className="font-bold text-xs text-slate-800 truncate">{prod.name}</p>
                    <p className="text-[11px] text-slate-500">{prod.category} • {formatCurrency(prod.price)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-amber-800 bg-amber-200 px-2 py-0.5 rounded border border-amber-300">
                      {prod.stock} un
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
