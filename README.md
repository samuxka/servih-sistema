# SERVIH - Sistema Completo de Gestão e Vendas (Web & Mobile)

Sistema moderno e integrado para gestão de vendas comerciais, composto por:
1. **Painel Administrativo Web (React + Vite + Tailwind CSS)**: CRUD de Funcionários, CRUD de Produtos, CRUD de Clientes e Monitor de Vendas em tempo real com auto-refresh e alertas sonoros/visuais.
2. **Aplicativo Mobile (React Native + Expo)**: Login exclusivo para vendedores com e-mail e senha, botão de **Nova Venda** (busca ou cadastro ágil de clientes, seleção de produtos com controle de estoque e envio instantâneo ao banco de dados) e tela de **Catálogo de Produtos**.
3. **Backend API REST (Node.js + Express + Prisma ORM + SQLite)**: Autenticação JWT, transações atômicas para abater estoque e sincronização em tempo real.

---

## 🚀 Como Executar o Sistema

### 1. Backend (API REST)
O servidor utiliza SQLite (banco de dados local zero-configuração `server/dev.db` já criado e populado).
```bash
cd server
npm install
npx prisma generate
npx prisma db push
npm run seed     # Popula usuários, clientes, produtos e vendas iniciais
npm run dev      # Roda em http://localhost:3333
```

### 2. Painel Web Administrativo
```bash
cd web
npm install
npm run dev      # Roda em http://localhost:5173
```
- Acesse pelo navegador: **`http://localhost:5173`**

### 3. Aplicativo Mobile (Expo)
```bash
cd mobile
npm install
npm start        # Inicia o Expo bundler
```
- Abra o aplicativo **Expo Go** no seu celular (Android ou iOS) e aponte a câmera para o QR Code no terminal.
- *Ou* pressione `w` no terminal para rodar o app no navegador web.
- *Ou* pressione `a` para abrir no emulador Android.

---

## 🔑 Credenciais Pré-Cadastradas

| Perfil | E-mail | Senha | Onde Usar |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin@servih.com` | `admin123` | Painel Web Admin |
| **Vendedor 1** | `carlos@servih.com` | `123456` | App Mobile & Web |
| **Vendedor 2** | `mariana@servih.com` | `123456` | App Mobile & Web |

---

## 📱 Funcionalidades do App Mobile

1. **Login de Funcionários**:
   - Autenticação rápida somente com e-mail e senha cadastrados no sistema.
   - Botões de preenchimento rápido para demonstração.
2. **Tela Principal**:
   - Métricas do vendedor (faturamento e total de pedidos do dia).
   - Botão em destaque **"REGISTRAR VENDA"**.
   - Botão **"CATÁLOGO DE PRODUTOS"**.
   - Botão **"Histórico de Pedidos"**.
3. **Página de Venda**:
   - **Cliente**: Buscar cliente cadastrado por nome/telefone/CPF **OU** cadastrar novo cliente diretamente na tela da venda.
   - **Produtos**: Seletor de produtos do catálogo com controle de quantidade (+ / -), validação de estoque e cálculo de subtotais e total geral.
   - **Pagamento**: Pix, Cartão de Crédito, Débito ou Dinheiro, com campo de observações.
   - **Registrar Venda**: Envia a venda via API. O estoque é abatido atomicamente e o Administrador recebe a notificação no painel web instantaneamente.
4. **Página de Catálogo**:
   - Lista completa com imagens, descrição, SKU, preços e status do estoque.
   - Botão "+ Vender" direto do catálogo para adicionar ao carrinho.

---

## 💻 Funcionalidades do Painel Web Admin

1. **Dashboard em Tempo Real**:
   - Monitoramento contínuo com sincronização automática a cada 5 segundos.
   - Alerta visual no topo sempre que uma nova venda chega do aplicativo móvel.
   - Indicadores de faturamento do dia, quantidade de vendas e produtos em estoque crítico.
2. **CRUD de Funcionários**:
   - Criar, visualizar, editar e desativar funcionários/vendedores que acessam o app mobile.
3. **CRUD de Produtos**:
   - Cadastro com nome, preço, estoque, categoria, código SKU e imagem.
4. **CRUD de Clientes**:
   - Cadastro e histórico completo de compras por cliente.
5. **Monitor de Vendas**:
   - Lista detalhada de todos os pedidos realizados, dados do vendedor responsável, cliente, lista de itens e comprovante completo.
