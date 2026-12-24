export const sellerPortal = window.location.pathname.replace(/\/+$/, '') === '/vendedores';
export const portalRole = sellerPortal ? 'EMPLOYEE' : 'ADMIN';
export const portalStorage = sellerPortal ? sessionStorage : localStorage;
export const tokenKey = sellerPortal ? '@servih:seller-token' : '@servih:token';
export const userKey = sellerPortal ? '@servih:seller-user' : '@servih:user';
export const portalAccessError = sellerPortal
  ? 'Esta área é exclusiva para vendedores. Use o painel administrativo para sua conta.'
  : 'Acesso exclusivo para administradores. Vendedores devem entrar na Área do Vendedor.';
