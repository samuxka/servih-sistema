import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  UserCheck, 
  Mail, 
  Phone, 
  MapPin, 
  FileText,
  ShoppingBag,
  Clock
} from 'lucide-react';
import { api } from '../services/api';
import type { Client, ClientReport } from '../types';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';

const paymentLabels: Record<string, string> = {
  PIX: 'Pix', DINHEIRO: 'Dinheiro', CARTAO_CREDITO: 'Cartão de crédito', CARTAO_DEBITO: 'Cartão de débito'
};
const paymentStatuses = { COMPLETED: 'Pago', PENDING_PAYMENT: 'Pendente', CANCELLED: 'Cancelado' };

export const Clients: React.FC = () => {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal Criar/Editar
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    document: '',
    address: '',
    city: '',
    state: '',
    notes: '',
    referredById: ''
  });
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Detalhes do Cliente e Histórico de Vendas
  const [viewingClient, setViewingClient] = useState<ClientReport | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [referrerOptions, setReferrerOptions] = useState<Client[]>([]);
  const [referrerStatus, setReferrerStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    if (!isModalOpen) return;
    let active = true;
    setReferrerStatus('loading');
    api.getClients().then((data: Client[]) => {
      if (!active) return;
      setReferrerOptions(data);
      setReferrerStatus('ready');
    }).catch(() => { if (active) setReferrerStatus('error'); });
    return () => { active = false; };
  }, [isModalOpen]);

  // Exclusão
  const [deletingClient, setDeletingClient] = useState<Client | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadClients = async () => {
    try {
      setLoading(true);
      const data = await api.getClients({ search: search || undefined });
      setClients(data);
    } catch (err: any) {
      console.error('Erro ao buscar clientes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadClients();
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handleOpenCreate = () => {
    setEditingClient(null);
    setFormData({
      name: '',
      email: '',
      phone: '',
      document: '',
      address: '',
      city: '',
      state: '',
      notes: '',
      referredById: ''
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cli: Client) => {
    setEditingClient(cli);
    setFormData({
      name: cli.name,
      email: cli.email || '',
      phone: cli.phone || '',
      document: cli.document || '',
      address: cli.address || '',
      city: cli.city || '',
      state: cli.state || '',
      notes: cli.notes || '',
      referredById: cli.referredById || ''
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleViewDetails = async (cli: Client) => {
    try {
      setLoadingDetails(true);
      const fullData = await api.getClientById(cli.id);
      setViewingClient(fullData);
    } catch (err) {
      alert('Erro ao carregar relatório do cliente');
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setIsSaving(true);

    try {
      const payload = { ...formData, referredById: formData.referredById || null };
      if (editingClient) {
        await api.updateClient(editingClient.id, payload);
      } else {
        await api.createClient(payload);
      }
      setIsModalOpen(false);
      loadClients();
    } catch (err: any) {
      setFormError(err.message || 'Erro ao salvar cliente');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingClient) return;
    setIsDeleting(true);
    try {
      await api.deleteClient(deletingClient.id);
      setDeletingClient(null);
      loadClients();
    } catch (err: any) {
      alert(err.message || 'Erro ao remover cliente');
    } finally {
      setIsDeleting(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };
  const totalPaid = (viewingClient?.sales ?? []).reduce((cents, sale) =>
    sale.status === 'COMPLETED' ? cents + Math.round(sale.totalAmount * 100) : cents, 0) / 100;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Gerenciamento de Clientes</h1>
          <p className="text-xs text-slate-500 mt-1">
            Base de clientes compartilhada com o App Mobile para seleção e registro de vendas
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-colors active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Cliente</span>
        </button>
      </div>

      {/* Busca */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, telefone, e-mail ou CPF..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
          />
        </div>
      </div>

      {/* Tabela de Clientes */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-slate-400">Carregando base de clientes...</p>
          </div>
        ) : clients.length === 0 ? (
          <div className="p-12 text-center">
            <UserCheck className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">Nenhum cliente cadastrado</p>
            <p className="text-xs text-slate-400 mt-1">
              Cadastre novos clientes aqui ou eles serão adicionados automaticamente pelas vendas do app
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto" role="region" aria-label="Tabela de clientes" tabIndex={0}>
            <table className="min-w-[640px] w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-4 px-6">Cliente</th>
                  <th className="py-4 px-6">Contato</th>
                  <th className="py-4 px-6">Localização</th>
                  <th className="py-4 px-6">Compras</th>
                  <th className="py-4 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {clients.map((cli) => (
                  <tr key={cli.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 font-bold flex items-center justify-center text-xs">
                          {cli.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <button type="button" className="text-left text-sm font-bold text-indigo-700 hover:underline"
                            onClick={() => handleViewDetails(cli)} disabled={loadingDetails} title="Abrir relatório">{cli.name}</button>
                          {cli.document && (
                            <p className="text-slate-400 text-[11px]">Doc: {cli.document}</p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <div className="space-y-1">
                        {cli.phone && (
                          <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{cli.phone}</span>
                          </div>
                        )}
                        {cli.email && (
                          <div className="flex items-center gap-1.5 text-slate-500">
                            <Mail className="w-3.5 h-3.5 text-slate-400" />
                            <span>{cli.email}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      {cli.city || cli.state ? (
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{[cli.city, cli.state].filter(Boolean).join(' - ')}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Não informado</span>
                      )}
                    </td>

                    <td className="py-4 px-6">
                      <button
                        onClick={() => handleViewDetails(cli)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 font-bold transition-colors"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-indigo-500" />
                        <span>{cli._count?.sales || 0} pedidos</span>
                      </button>
                    </td>

                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleOpenEdit(cli)}
                          className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Editar Cliente"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeletingClient(cli)}
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Excluir Cliente"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Criação / Edição */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingClient ? 'Editar Cliente' : 'Cadastrar Novo Cliente'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nome Completo / Razão Social *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ex: João da Silva"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Telefone / WhatsApp</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="(11) 98888-7777"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">CPF ou CNPJ</label>
              <input
                type="text"
                value={formData.document}
                onChange={(e) => setFormData({ ...formData, document: e.target.value })}
                placeholder="000.000.000-00"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">E-mail</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="cliente@email.com"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Cidade</label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                placeholder="Ex: São Paulo"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Estado (UF)</label>
              <input
                type="text"
                maxLength={2}
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value.toUpperCase() })}
                placeholder="SP"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500 uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Endereço Completo</label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="Rua, número, complemento e bairro"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
            Indicado por
            <select className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
              value={formData.referredById} disabled={referrerStatus !== 'ready'}
              onChange={(event) => setFormData({ ...formData, referredById: event.target.value })}>
              <option value="">Sem indicação</option>
              {formData.referredById && !referrerOptions.some(({ id }) => id === formData.referredById) && (
                <option value={formData.referredById}>Indicação cadastrada</option>
              )}
              {referrerOptions.filter(({ id }) => id !== editingClient?.id).map((client) => (
                <option key={client.id} value={client.id}>{client.name}{client.email ? ` · ${client.email}` : ''}</option>
              ))}
            </select>
            {referrerStatus === 'loading' && <span role="status">Carregando clientes…</span>}
            {referrerStatus === 'error' && <span role="status">Não foi possível carregar as opções de indicação.</span>}
          </label>

          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition-colors disabled:opacity-50"
            >
              {isSaving ? 'Salvando...' : editingClient ? 'Salvar Alterações' : 'Cadastrar Cliente'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal de Histórico de Compras do Cliente */}
      <Modal
        isOpen={Boolean(viewingClient)}
        onClose={() => setViewingClient(null)}
        title={`Relatório de ${viewingClient?.name || ''}`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          {viewingClient && (
            <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="mb-3 text-sm font-bold text-slate-900">Dados do cliente</h3>
              <dl className="grid grid-cols-1 gap-3 break-words text-sm sm:grid-cols-2">
                {[
                  ['Telefone', viewingClient.phone],
                  ['E-mail', viewingClient.email],
                  ['CPF/CNPJ', viewingClient.document],
                  ['Endereço', [viewingClient.address, viewingClient.city, viewingClient.state].filter(Boolean).join(', ')],
                  ['Cadastro', viewingClient.createdAt && new Date(viewingClient.createdAt).toLocaleDateString('pt-BR')],
                  ['Total em compras pagas', formatCurrency(totalPaid)],
                  ...(viewingClient.notes ? [['Observações', viewingClient.notes]] : []),
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                    <dd className="text-slate-900">{value || '—'}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <section className="rounded-xl border border-slate-200 p-4">
            <h3 className="text-sm font-bold text-slate-900">Clientes indicados</h3>
            {(viewingClient?.referrals?.length ?? 0) > 0 ? (
              <ul className="mt-2 space-y-1 text-sm text-slate-700">
                {viewingClient?.referrals.map((referral) => (
                  <li key={referral.id}>{referral.name} · {new Date(referral.createdAt).toLocaleDateString('pt-BR')}</li>
                ))}
              </ul>
            ) : <p className="mt-2 text-sm text-slate-600">Nenhuma indicação registrada.</p>}
          </section>
          <h3 className="text-sm font-bold text-slate-900">Histórico de compras</h3>
          {(!viewingClient?.sales || viewingClient.sales.length === 0) ? (
            <p className="text-center py-8 text-xs text-slate-400">
              Nenhuma compra registrada para este cliente até o momento.
            </p>
          ) : (
            <div className="space-y-3">
              {viewingClient.sales.map((sale) => (
                <div key={sale.id} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-xs text-indigo-700">{sale.saleNumber == null ? 'Pedido' : `Pedido #${sale.saleNumber}`}</span>
                    <span className="font-extrabold text-sm text-emerald-600">
                      {formatCurrency(sale.totalAmount)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mb-2">
                    {new Date(sale.createdAt).toLocaleString('pt-BR')} · {paymentLabels[sale.paymentMethod] ?? sale.paymentMethod} · {paymentStatuses[sale.status] ?? sale.status}
                    {sale.employee?.name && ` · Vendedor: ${sale.employee.name}`}
                  </p>
                  <div className="border-t border-slate-200/80 pt-2 space-y-1">
                    {sale.items?.map((item) => (
                      <div key={item.id} className="flex justify-between gap-3 text-xs text-slate-600">
                        <span>{item.quantity}x {item.product?.name ?? 'Produto indisponível'}</span>
                        <span className="shrink-0">{formatCurrency(item.subtotal)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        isOpen={Boolean(deletingClient)}
        onClose={() => setDeletingClient(null)}
        onConfirm={handleDelete}
        title="Remover Cliente"
        message={`Tem certeza que deseja remover ${deletingClient?.name}? Se o cliente possuir compras, a exclusão será bloqueada para manter a integridade fiscal.`}
        isLoading={isDeleting}
      />
    </div>
  );
};
