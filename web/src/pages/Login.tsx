import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { sellerPortal } from '../services/portal';
import { api } from '../services/api';
import { Lock, Mail, ArrowRight, User, Phone, AlertCircle } from 'lucide-react';

export const Login: React.FC = () => {
  const { login, registerAdmin } = useAuth();
  const [isRegistering, setIsRegistering] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    if (sellerPortal) return;
    api.getSetupStatus()
      .then((res) => {
        if (res.needsSetup) {
          setNeedsSetup(true);
          setIsRegistering(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (isRegistering) {
        await registerAdmin({ name, email, password, phone });
      } else {
        await login({ email, password });
      }
    } catch (err: any) {
      setError(err.message || 'Falha ao processar solicitação. Verifique seus dados.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-lg p-5 sm:p-8">
        <div className="text-center mb-6">
          <div className="inline-flex w-12 h-12 rounded-lg bg-indigo-600 items-center justify-center text-white mb-3">
            <img src="/servih-logo.png" alt="" className="h-full w-full rounded-lg bg-white object-contain" />
          </div>
          <h1 className="text-xl font-bold text-white tracking-wide">
            {isRegistering ? 'Criar Primeiro Administrador' : sellerPortal ? 'Área do Vendedor' : 'Painel Administrativo'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isRegistering
              ? 'Configure a primeira conta de administrador para acessar o sistema'
              : sellerPortal ? 'Acesse sua carteira de clientes e suas vendas' : 'Acesso exclusivo para administradores'}
          </p>

          <a className="mt-4 inline-block text-sm font-medium text-indigo-300 hover:underline" href={sellerPortal ? '/' : '/vendedores'}>
            {sellerPortal ? 'Painel administrativo' : 'Entrar na área do vendedor'}
          </a>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-950 border border-red-800 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegistering && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Nome Completo
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nome do administrador"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded text-white placeholder-slate-600 text-xs focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              E-mail {isRegistering ? 'do Administrador' : ''}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@empresa.com"
                className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded text-white placeholder-slate-600 text-xs focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Senha
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Senha de acesso"
                className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded text-white placeholder-slate-600 text-xs focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          {isRegistering && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Telefone (opcional)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-950 border border-slate-800 rounded text-white placeholder-slate-600 text-xs focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded flex items-center justify-center gap-2 transition-colors disabled:opacity-50 mt-2"
          >
            <span>
              {isLoading
                ? 'Processando...'
                : isRegistering
                ? 'Criar Conta de Administrador'
                : 'Entrar no Sistema'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {!sellerPortal && !needsSetup && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => {
                setIsRegistering(!isRegistering);
                setError('');
              }}
              className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
            >
              {isRegistering ? 'Já possui conta? Fazer Login' : 'Primeiro Acesso? Criar Administrador Inicial'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
