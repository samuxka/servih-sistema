import { AffiliateLink } from '../components/AffiliateLink';
import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  UserCheck, 
  UserX, 
  Mail, 
  Phone, 
  Shield, 
  ShoppingBag,
  Sparkles
} from 'lucide-react';
import { api } from '../services/api';
import { User } from '../types';
import { Modal } from '../components/Modal';
import { EmployeeReportModal } from '../components/EmployeeReportModal';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog } from '../components/ConfirmDialog';

export const Employees: React.FC = () => {
  const { isAdmin } = useAuth();
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [fetchError, setFetchError] = useState('');

  // Modal de Criar/Editar
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reportEmployee, setReportEmployee] = useState<User | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<User | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'EMPLOYEE',
    phone: '',
    cpf: '',
    address: '',
    active: true
  });
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Modal de Exclusão
  const [deletingEmployee, setDeletingEmployee] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadEmployees = async () => {
    try {
      setLoading(true);
      setFetchError('');
      const data = await api.getEmployees({
        search: search.trim() ? search.trim() : undefined,
        role: filterRole ? filterRole : undefined
      });
      setEmployees(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error('Erro ao buscar vendedores:', err);
      setFetchError(err.message || 'Erro ao carregar lista de vendedores');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEmployees();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, filterRole]);

  const handleOpenCreate = () => {
    setEditingEmployee(null);
    setFormData({
      name: '',
      email: '',
      password: '',
      role: 'EMPLOYEE',
      phone: '',
      cpf: '',
      address: '',
      active: true
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (emp: User) => {
    setEditingEmployee(emp);
    setFormData({
      name: emp.name,
      email: emp.email,
      password: '', // Deixa vazio para não alterar caso não queira
      role: emp.role,
      phone: emp.phone || '',
      cpf: emp.cpf || '',
      address: emp.address || '',
      active: emp.active
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setIsSaving(true);

    try {
      if (editingEmployee) {
        await api.updateEmployee(editingEmployee.id, formData);
      } else {
        if (!formData.password) {
          throw new Error('A senha é obrigatória para um novo vendedor');
        }
        await api.createEmployee(formData);
      }
      setIsModalOpen(false);
      loadEmployees();
    } catch (err: any) {
      setFormError(err.message || 'Erro ao salvar vendedor');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingEmployee) return;
    setIsDeleting(true);
    try {
      await api.deleteEmployee(deletingEmployee.id);
      setDeletingEmployee(null);
      loadEmployees();
    } catch (err: any) {
      alert(err.message || 'Erro ao remover vendedor');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Gerenciamento de Vendedores</h1>
          <p className="text-xs text-slate-500 mt-1">
            Cadastre os vendedores e administradores que terão acesso ao App Mobile e Web
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => loadEmployees()}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg border border-slate-300 transition-colors"
            title="Atualizar lista"
          >
            Atualizar
          </button>
          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Vendedor</span>
          </button>
        </div>
      </div>

      {fetchError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs flex items-center justify-between">
          <span>{fetchError}</span>
          <button
            onClick={() => loadEmployees()}
            className="underline font-bold ml-2"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Filtros e Busca */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou e-mail..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            className="max-w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-indigo-500"
          >
            <option value="">Todos os Cargos</option>
            <option value="ADMIN">Administrador</option>
            <option value="EMPLOYEE">Vendedor</option>
          </select>
        </div>
      </div>

      {/* Tabela de Vendedores */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-slate-400">Carregando lista de vendedores...</p>
          </div>
        ) : employees.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-600">Nenhum vendedor encontrado</p>
            <p className="text-xs text-slate-400 mt-1">Tente ajustar a busca ou clique em 'Novo Vendedor'</p>
          </div>
        ) : (
          <div className="overflow-x-auto" role="region" aria-label="Tabela de vendedores" tabIndex={0}>
            <table className="min-w-[680px] w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-6">Vendedor</th>
                  <th className="py-3 px-6">Contato</th>
                  <th className="py-3 px-6">Cargo / Acesso</th>
                  <th className="py-3 px-6">Vendas Realizadas</th>
                  <th className="py-3 px-6">Status</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold flex items-center justify-center text-xs">
                          {emp.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          {isAdmin ? (
                            <button type="button" className="text-left text-sm font-bold text-indigo-700 hover:underline"
                              onClick={() => setReportEmployee(emp)} title="Abrir relatório">{emp.name}</button>
                          ) : <p className="text-sm font-bold text-slate-900">{emp.name}</p>}
                          <p className="text-slate-500 text-[11px]">{emp.email}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-slate-600">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span>{emp.email}</span>
                        </div>
                        {emp.phone && (
                          <div className="flex items-center gap-1.5 text-slate-500">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span>{emp.phone}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        emp.role === 'ADMIN'
                          ? 'bg-purple-50 text-purple-700 border border-purple-200'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      }`}>
                        <Shield className="w-3 h-3" />
                        <span>{emp.role === 'ADMIN' ? 'Administrador' : 'Vendedor (Mobile)'}</span>
                      </span>
                    </td>

                    <td className="py-4 px-6">
                      <div className="flex items-center gap-1.5 font-bold text-slate-800">
                        <ShoppingBag className="w-3.5 h-3.5 text-indigo-500" />
                        <span>{emp._count?.sales || 0} vendas</span>
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        emp.active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}>
                        {emp.active ? <UserCheck className="w-3 h-3" /> : <UserX className="w-3 h-3" />}
                        <span>{emp.active ? 'Ativo' : 'Inativo'}</span>
                      </span>
                    </td>

                    <td className="py-4 px-6 text-right">
                      <div className="flex items-start justify-end gap-2">
                        {emp.role === 'EMPLOYEE' && emp.active && <AffiliateLink sellerId={emp.id} />}
                        <button
                          onClick={() => handleOpenEdit(emp)}
                          className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Editar Vendedor"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeletingEmployee(emp)}
                          className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Remover / Desativar"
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

      {reportEmployee && <EmployeeReportModal key={reportEmployee.id} employee={reportEmployee} onClose={() => setReportEmployee(null)} />}
      {/* Modal de Criação / Edição */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingEmployee ? 'Editar Vendedor' : 'Novo Vendedor'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="grid gap-1 text-xs font-semibold text-slate-700">
            Morada
            <input type="text" autoComplete="street-address" maxLength={300}
              value={formData.address} onChange={(event) => setFormData({ ...formData, address: event.target.value })}
              placeholder="Rua, número, código postal e localidade"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <label className="grid gap-1 text-xs font-semibold text-slate-700">
            CPF
            <input type="text" inputMode="numeric" maxLength={14} placeholder="000.000.000-00"
              value={formData.cpf} onChange={(event) => setFormData({ ...formData, cpf: event.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-xs">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nome Completo *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ex: Carlos Silva"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">E-mail de Acesso *</label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="funcionario@servih.com"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {editingEmployee ? 'Nova Senha (opcional)' : 'Senha de Acesso *'}
              </label>
              <input
                type="password"
                required={!editingEmployee}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder={editingEmployee ? 'Deixe em branco para manter' : 'Mínimo 6 dígitos'}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Cargo / Papel</label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                <option value="EMPLOYEE">Vendedor no app</option>
                <option value="ADMIN">Administrador (Acesso Total)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Telefone / WhatsApp</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="(11) 99999-9999"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="activeCheckbox"
              checked={formData.active}
              onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
              className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
            />
            <label htmlFor="activeCheckbox" className="text-xs font-semibold text-slate-700 cursor-pointer">
              Conta Ativa (Permite login no aplicativo e sistema)
            </label>
          </div>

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
              {isSaving ? 'Salvando...' : editingEmployee ? 'Salvar Alterações' : 'Cadastrar Vendedor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirmação de Exclusão */}
      <ConfirmDialog
        isOpen={Boolean(deletingEmployee)}
        onClose={() => setDeletingEmployee(null)}
        onConfirm={handleDelete}
        title="Remover Vendedor"
        message={`Tem certeza que deseja remover o vendedor ${deletingEmployee?.name}? Caso já possua vendas registradas, a conta será apenas desativada para manter os registros contábeis.`}
        isLoading={isDeleting}
      />
    </div>
  );
};
