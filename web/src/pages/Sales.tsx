import { AffiliateContacts, AffiliateSaleForm } from '../components/AffiliateSales';
import React, { useState, useEffect } from 'react';
import { 
  ShoppingBag, 
  Search, 
  Eye, 
  Calendar, 
  User, 
  CreditCard, 
  CheckCircle2, 
  RefreshCw,
  Printer,
  Sparkles,
  ArrowRight,
  Clock,
  Check
} from 'lucide-react';
import { api } from '../services/api';
import { Sale } from '../types';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';

export const Sales: React.FC = () => {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [search, setSearch] = useState('');
  const [confirmingSale, setConfirmingSale] = useState<Sale | null>(null);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);

  const loadSales = async (isManual = false) => {
    try {
      if (isManual) setIsRefreshing(true);
      const data = await api.getSales({ limit: 100 });
      setSales(data);
      setSelectedSale((current) => current && (data.find(({ id }) => id === current.id) ?? null));
      setConfirmingSale((current) => current && (
        data.find(({ id, status, totalAmount, paymentMethod }) =>
          id === current.id && status === 'PENDING_PAYMENT' &&
          totalAmount === current.totalAmount && paymentMethod === current.paymentMethod
        ) ?? null
      ));
    } catch (err) {
      console.error('Erro ao buscar vendas:', err);
    } finally {
      setLoading(false);
      if (isManual) setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadSales();
    // Auto-refresh a cada 5s para refletir imediatamente as vendas geradas no mobile
    const interval = setInterval(() => {
      loadSales();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };

  const handleConfirmPayment = async () => {
    if (!confirmingSale) return;
    try {
      setIsConfirmingPayment(true);
      const updated = await api.confirmPayment(confirmingSale.id);
      // Atualiza lista e venda selecionada
      setSales((prev) => prev.map((s) => (s.id === updated.id ? { ...s, status: updated.status } : s)));
      if (selectedSale?.id === updated.id) {
        setSelectedSale((prev) => (prev ? { ...prev, status: updated.status } : null));
      }
      setConfirmingSale(null);
    } catch (err: any) {
      alert(err.message || 'Erro ao confirmar pagamento');
    } finally {
      setIsConfirmingPayment(false);
    }
  };

  const filteredSales = sales.filter((s) => {
    const q = search.toLowerCase();
    return (
      s.client.name.toLowerCase().includes(q) ||
      s.employee.name.toLowerCase().includes(q) ||
      String(s.saleNumber).includes(q) ||
      s.paymentMethod.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-800 flex flex-wrap items-center gap-2 sm:text-xl">
            <span>Monitor de Vendas & Pedidos</span>

          </h1>
          <p className="text-xs text-slate-500 mt-1">
            As vendas registradas no app aparecem aqui automaticamente
          </p>
        </div>

        <button
          onClick={() => loadSales(true)}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-indigo-600' : ''}`} />
          <span>{isRefreshing ? 'Atualizando...' : 'Atualizar Lista'}</span>
        </button>
      </div>

      <AffiliateContacts />

      {/* Busca */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por cliente, vendedor ou número..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
          />
        </div>
      </div>

      {/* Tabela de Vendas */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-slate-400">Carregando pedidos de venda...</p>
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="p-12 text-center">
            <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">Nenhuma venda encontrada</p>
            <p className="text-xs text-slate-400 mt-1">
              Assim que um vendedor registrar uma venda no aplicativo móvel, ela aparecerá aqui automaticamente!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto" role="region" aria-label="Tabela de vendas" tabIndex={0}>
            <table className="min-w-[840px] w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-4 px-6">Nº Pedido</th>
                  <th className="py-4 px-6">Data & Hora</th>
                  <th className="py-4 px-6">Cliente</th>
                  <th className="py-4 px-6">Vendedor (App)</th>
                  <th className="py-4 px-6">Forma Pagto</th>
                  <th className="py-4 px-6">Total (R$)</th>
                  <th className="py-4 px-6">Status</th>
                  <th className="py-4 px-6 text-right">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {filteredSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-6">
                      <span className="font-extrabold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-xl text-xs">
                        #{sale.saleNumber || 1}
                      </span>
                    </td>

                    <td className="py-4 px-6">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDate(sale.createdAt)}</span>
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <div>
                        <p className="font-bold text-slate-800 text-sm">{sale.client?.name}</p>
                        {sale.client?.phone && (
                          <p className="text-slate-400 text-[11px]">{sale.client.phone}</p>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold flex items-center justify-center text-[11px]">
                          {sale.employee?.name?.charAt(0) || 'F'}
                        </div>
                        <span className="font-medium text-slate-700">{sale.employee?.name}</span>
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 uppercase">
                        <CreditCard className="w-3 h-3 text-slate-400" />
                        <span>{sale.paymentMethod}</span>
                      </span>
                    </td>

                    <td className="py-4 px-6">
                      <span className="text-sm font-black text-emerald-600">
                        {formatCurrency(sale.totalAmount)}
                      </span>
                    </td>

                    <td className="py-4 px-6">
                      {sale.status === 'COMPLETED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          <span>Concluída</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-3 h-3 text-amber-500" />
                          <span>Aguardando Pagamento</span>
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => setSelectedSale(sale)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver Itens</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Detalhes da Venda */}
      <Modal
        isOpen={Boolean(selectedSale)}
        onClose={() => setSelectedSale(null)}
        title={`Detalhes do Pedido #${selectedSale?.saleNumber || 1}`}
        maxWidth="max-w-2xl"
      >
        {selectedSale && (
          <div className="space-y-6">
            {/* Header com resumo */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-wrap justify-between items-center gap-4">
              <div>
                <p className="text-xs text-slate-500">Data da Venda</p>
                <p className="font-bold text-slate-800 text-sm">{formatDate(selectedSale.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Forma de Pagamento</p>
                <p className="font-bold text-indigo-600 text-sm uppercase">{selectedSale.paymentMethod}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Valor Total da Venda</p>
                <p className="font-black text-emerald-600 text-lg">{formatCurrency(selectedSale.totalAmount)}</p>
                {!!selectedSale.cardFeeCents && (
                  <p className="text-xs text-slate-500">Inclui {formatCurrency(selectedSale.cardFeeCents / 100)} de taxa de cartão</p>
                )}
              </div>
            </div>

            <AffiliateSaleForm key={selectedSale.id} sale={selectedSale} onSaved={result => {
              setSelectedSale(current => current?.id === selectedSale.id ? { ...current, ...result } : current);
              void loadSales();
            }} />

            {/* Informações de Vendedor e Cliente */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-white border border-slate-200">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  Dados do Cliente
                </span>
                <p className="font-bold text-slate-800 text-sm">{selectedSale.client.name}</p>
                <p className="text-xs text-slate-500 mt-1">Tel: {selectedSale.client.phone || 'Não informado'}</p>
                {selectedSale.client.document && (
                  <p className="text-xs text-slate-500">Doc: {selectedSale.client.document}</p>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-white border border-slate-200">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  Vendedor Responsável
                </span>
                <p className="font-bold text-slate-800 text-sm">{selectedSale.employee.name}</p>
                <p className="text-xs text-slate-500 mt-1">{selectedSale.employee.email}</p>
                <span className="inline-block mt-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">
                  Registrado via App Mobile
                </span>
              </div>
            </div>

            {/* Lista de Itens do Pedido */}
            <div>
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                Produtos Comprados ({selectedSale.items.length})
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {selectedSale.items.map((item) => (
                  <div key={item.id} className="p-3.5 flex items-center justify-between bg-white text-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-600 text-xs">
                        {item.quantity}x
                      </div>
                      <div>
                        <p className="font-bold text-slate-800">{item.product?.name || 'Produto'}</p>
                        <p className="text-slate-400 text-[11px]">
                          Preço Unitário: {formatCurrency(item.unitPrice)}
                        </p>
                      </div>
                    </div>
                    <span className="font-extrabold text-slate-900">
                      {formatCurrency(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {selectedSale.notes && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                <strong>Observações:</strong> {selectedSale.notes}
              </div>
            )}

            {/* Status e Ação de Pagamento */}
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">Status atual:</span>
                {selectedSale.status === 'COMPLETED' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Pagamento Confirmado (Venda Concluída)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    <span>Aguardando Confirmação de Pagamento</span>
                  </span>
                )}
              </div>

              {selectedSale.status !== 'COMPLETED' && (
                <button
                  type="button"
                  onClick={() => setConfirmingSale(selectedSale)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-colors active:scale-95"
                >
                  <Check className="w-4 h-4" />
                  <span>Confirmar Pagamento</span>
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Confirmação de Pagamento */}
      <ConfirmDialog
        isOpen={Boolean(confirmingSale)}
        onClose={() => setConfirmingSale(null)}
        onConfirm={handleConfirmPayment}
        title="Confirmar Pagamento do Pedido"
        message={`Deseja confirmar o recebimento do pagamento do Pedido #${confirmingSale?.saleNumber || 1} no valor de ${confirmingSale ? formatCurrency(confirmingSale.totalAmount) : ''}? Após a confirmação, a venda será dada como concluída no sistema.`}
        confirmLabel="Confirmar Pagamento"
        confirmVariant="success"
        isLoading={isConfirmingPayment}
      />
    </div>
  );
};
