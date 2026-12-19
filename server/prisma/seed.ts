import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error('Seed destrutivo bloqueado. Use ALLOW_DEMO_SEED=true somente em banco de desenvolvimento descartável.');
  }
  console.log('🌱 Iniciando seed do banco de dados...');

  // Limpar dados existentes
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.product.deleteMany();
  await prisma.client.deleteMany();
  await prisma.user.deleteMany();

  // Senhas criptografadas
  const adminPassword = await bcrypt.hash('admin123', 10);
  const employeePassword = await bcrypt.hash('123456', 10);

  // Criar Administrador
  const admin = await prisma.user.create({
    data: {
      name: 'Administrador Servih',
      email: 'admin@servih.com',
      password: adminPassword,
      role: 'ADMIN',
      phone: '(11) 98765-4321',
      active: true
    }
  });

  // Criar Funcionários
  const employee1 = await prisma.user.create({
    data: {
      name: 'Carlos Oliveira',
      email: 'carlos@servih.com',
      password: employeePassword,
      role: 'EMPLOYEE',
      phone: '(11) 97123-4567',
      active: true
    }
  });

  const employee2 = await prisma.user.create({
    data: {
      name: 'Mariana Souza',
      email: 'mariana@servih.com',
      password: employeePassword,
      role: 'EMPLOYEE',
      phone: '(11) 96234-5678',
      active: true
    }
  });

  console.log('✅ Usuários e funcionários criados:');
  console.log('   Admin: admin@servih.com / admin123');
  console.log('   Funcionário: carlos@servih.com / 123456');
  console.log('   Funcionário: mariana@servih.com / 123456');

  // Criar Produtos
  const productsData = [
    {
      name: 'Smartphone Galaxy S24 256GB',
      description: 'Smartphone topo de linha com tela AMOLED 120Hz e câmera tripla 50MP',
      price: 4899.90,
      stock: 18,
      category: 'Smartphones',
      sku: 'GALAXY-S24-256',
      imageUrl: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=500&auto=format&fit=crop&q=60'
    },
    {
      name: 'iPhone 15 Pro 128GB Titânio',
      description: 'Design em titânio aeroespacial, chip A17 Pro e sistema de câmera avançado',
      price: 7299.00,
      stock: 12,
      category: 'Smartphones',
      sku: 'IPHONE-15PRO-128',
      imageUrl: 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=500&auto=format&fit=crop&q=60'
    },
    {
      name: 'Fone de Ouvido Bluetooth Sony WH-1000XM5',
      description: 'Cancelamento de ruído líder de mercado e áudio de alta resolução',
      price: 1899.00,
      stock: 25,
      category: 'Áudio',
      sku: 'SONY-WH1000XM5',
      imageUrl: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=500&auto=format&fit=crop&q=60'
    },
    {
      name: 'Notebook Dell XPS 13 i7 16GB SSD 512GB',
      description: 'Ultraportátil premium com tela InfinityEdge e bateria de longa duração',
      price: 8499.00,
      stock: 8,
      category: 'Informática',
      sku: 'DELL-XPS13-I7',
      imageUrl: 'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=500&auto=format&fit=crop&q=60'
    },
    {
      name: 'Mouse Sem Fio Logitech MX Master 3S',
      description: 'Sensor de 8000 DPI com cliques silenciosos e rolagem eletromagnética',
      price: 549.90,
      stock: 35,
      category: 'Acessórios',
      sku: 'LOGI-MXM3S',
      imageUrl: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=500&auto=format&fit=crop&q=60'
    },
    {
      name: 'Teclado Mecânico Keychron K2 RGB',
      description: 'Teclado mecânico compacto sem fio com switches Gateron Hot-Swappable',
      price: 699.00,
      stock: 20,
      category: 'Acessórios',
      sku: 'KEYCHRON-K2',
      imageUrl: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=500&auto=format&fit=crop&q=60'
    },
    {
      name: 'Monitor LG UltraWide 29" IPS Full HD',
      description: 'Proporção 21:9 com HDR10, sRGB 99% e compatibilidade AMD FreeSync',
      price: 1199.00,
      stock: 14,
      category: 'Informática',
      sku: 'LG-UW-29',
      imageUrl: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=500&auto=format&fit=crop&q=60'
    },
    {
      name: 'Carregador Portátil Power Bank 20.000mAh Anker',
      description: 'Carregamento rápido USB-C PowerIQ para múltiplos dispositivos',
      price: 249.90,
      stock: 45,
      category: 'Acessórios',
      sku: 'ANKER-PB-20K',
      imageUrl: 'https://images.unsplash.com/photo-1609592426868-69ce522d0b54?w=500&auto=format&fit=crop&q=60'
    }
  ];

  const products = [];
  for (const p of productsData) {
    const prod = await prisma.product.create({ data: p });
    products.push(prod);
  }
  console.log(`✅ ${products.length} produtos cadastrados`);

  // Criar Clientes
  const clientsData = [
    {
      name: 'Roberto Andrade Silva',
      email: 'roberto.andrade@email.com',
      phone: '(11) 98111-2233',
      document: '123.456.789-01',
      city: 'São Paulo',
      state: 'SP',
      address: 'Av. Paulista, 1000 - Bela Vista'
    },
    {
      name: 'Camila Fernandes Costa',
      email: 'camila.fernandes@email.com',
      phone: '(21) 97222-3344',
      document: '234.567.890-12',
      city: 'Rio de Janeiro',
      state: 'RJ',
      address: 'Rua Barata Ribeiro, 450 - Copacabana'
    },
    {
      name: 'Lucas Pereira Rocha',
      email: 'lucas.rocha@email.com',
      phone: '(31) 99333-4455',
      document: '345.678.901-23',
      city: 'Belo Horizonte',
      state: 'MG',
      address: 'Rua da Bahia, 1200 - Centro'
    },
    {
      name: 'Ana Beatriz Martins',
      email: 'ana.martins@email.com',
      phone: '(41) 98444-5566',
      document: '456.789.012-34',
      city: 'Curitiba',
      state: 'PR',
      address: 'Rua XV de Novembro, 800 - Centro'
    }
  ];

  const clients = [];
  for (const c of clientsData) {
    const cli = await prisma.client.create({ data: c });
    clients.push(cli);
  }
  console.log(`✅ ${clients.length} clientes cadastrados`);

  // Criar Vendas de Exemplo
  // Venda 1: Carlos vendeu Galaxy S24 e Fone Sony para Roberto
  const sale1 = await prisma.sale.create({
    data: {
      saleNumber: 1,
      employeeId: employee1.id,
      clientId: clients[0].id,
      totalAmount: 4899.90 + 1899.00,
      paymentMethod: 'PIX',
      notes: 'Cliente solicitou entrega expressa',
      items: {
        create: [
          {
            productId: products[0].id,
            quantity: 1,
            unitPrice: 4899.90,
            subtotal: 4899.90
          },
          {
            productId: products[2].id,
            quantity: 1,
            unitPrice: 1899.00,
            subtotal: 1899.00
          }
        ]
      }
    }
  });

  // Venda 2: Mariana vendeu Mouse MX e Teclado Keychron para Camila
  const sale2 = await prisma.sale.create({
    data: {
      saleNumber: 2,
      employeeId: employee2.id,
      clientId: clients[1].id,
      totalAmount: 549.90 + 699.00,
      paymentMethod: 'CARTAO_CREDITO',
      notes: 'Parcelado em 3x',
      items: {
        create: [
          {
            productId: products[4].id,
            quantity: 1,
            unitPrice: 549.90,
            subtotal: 549.90
          },
          {
            productId: products[5].id,
            quantity: 1,
            unitPrice: 699.00,
            subtotal: 699.00
          }
        ]
      }
    }
  });

  console.log(`✅ ${[sale1, sale2].length} vendas de exemplo geradas`);
  console.log('🚀 Seed concluído com sucesso!');
}

main()
  .catch((e) => {
    console.error('❌ Erro durante o seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
