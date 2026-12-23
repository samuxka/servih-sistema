import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  FlatList,
  Platform,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileApi, RequestError, SessionExpiredError } from '../services/api';
import { Client, Product, CartItem, Sale, PaymentMethod } from '../types';

interface SaleScreenProps {
  route: any;
  navigation: any;
}

export const SaleScreen: React.FC<SaleScreenProps> = ({ route, navigation }) => {
  // Inicialização com produto vindo do catálogo (caso tenha vindo de lá)
  const initialProduct: Product | undefined = route?.params?.initialProduct;

  const editingSale: Sale | undefined = route?.params?.editingSale;
  const previousItems = new Map<string, { quantity: number; unitPrice: number }>();
  for (const item of editingSale?.items ?? []) {
    previousItems.set(item.product.id, {
      quantity: (previousItems.get(item.product.id)?.quantity ?? 0) + item.quantity,
      unitPrice: item.unitPrice
    });
  }
  function productForCart(product: Product): Product {
    const previous = previousItems.get(product.id);
    return previous ? { ...product, stock: product.stock + previous.quantity, price: previous.unitPrice } : product;
  }

  // Estado do Cliente: "existing" ou "new"
  const [clientMode, setClientMode] = useState<'existing' | 'new'>('existing');
  const [existingClients, setExistingClients] = useState<Client[]>([]);
  const [clientSearch, setClientSearch] = useState('');
  const [selectedClient, setSelectedClient] = useState<Client | null>(editingSale?.client ?? null);

  // Formulário de Novo Cliente na hora da venda
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientDoc, setNewClientDoc] = useState('');
  const [newClientAddress, setNewClientAddress] = useState('');

  // Carrinho de Produtos
  const [cart, setCart] = useState<CartItem[]>(() => {
    const products = new Map(editingSale?.items.map(({ product }) => [product.id, product]));
    return [...products.values()].map((product) => ({
      product: productForCart(product), quantity: previousItems.get(product.id)!.quantity
    }));
  });
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [isProductPickerOpen, setIsProductPickerOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  // Pagamento e Observação
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(editingSale?.paymentMethod ?? 'PIX');
  const [notes, setNotes] = useState(editingSale?.notes ?? '');
  const [cardFee, setCardFee] = useState<Awaited<ReturnType<typeof mobileApi.getCardFee>> | null>(null);
  const [cardFeeError, setCardFeeError] = useState(false);
  const [feeAttempt, setFeeAttempt] = useState(0);
  const cardPayment = paymentMethod === 'CARTAO_CREDITO' || paymentMethod === 'CARTAO_DEBITO';

  const samePayment = editingSale && paymentMethod === editingSale.paymentMethod &&
    cart.length === previousItems.size && cart.every(({ product, quantity }) => previousItems.get(product.id)?.quantity === quantity);

  useEffect(() => {
    if (!cardPayment || samePayment) return;
    const controller = new AbortController();
    setCardFee(null);
    setCardFeeError(false);
    mobileApi.getCardFee(controller.signal).then((fee) => {
      if (!controller.signal.aborted) setCardFee(fee);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted && !(error instanceof SessionExpiredError)) setCardFeeError(true);
    });
    return () => controller.abort();
  }, [cardPayment, samePayment, feeAttempt]);

  // Estado de envio
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successSale, setSuccessSale] = useState<any | null>(null);

  // Carrega clientes e produtos ao abrir
  useEffect(() => {
    loadClientsAndProducts();
  }, []);

  // Adiciona produto inicial se veio da tela de catálogo
  useEffect(() => {
    if (initialProduct) {
      setCart([{ product: initialProduct, quantity: 1 }]);
    }
  }, [initialProduct]);

  const loadClientsAndProducts = async () => {
    try {
      const [clientsData, prodsData] = await Promise.all([
        mobileApi.getClients(),
        mobileApi.getProducts()
      ]);
      setExistingClients(clientsData);
      setAllProducts(prodsData.map(productForCart));
    } catch (err) {
      if (err instanceof SessionExpiredError) return;
      console.error('Erro ao carregar dados iniciais:', err);
    }
  };

  const formatCurrency = (val: number) => {
    return `R$ ${val.toFixed(2).replace('.', ',')}`;
  };

  // Funções do Carrinho
  const handleAddToCart = (product: Product) => {
    const existingIndex = cart.findIndex((item) => item.product.id === product.id);
    if (existingIndex >= 0) {
      const currentQty = cart[existingIndex].quantity;
      if (currentQty + 1 > product.stock) {
        Alert.alert('Estoque Insuficiente', `Estoque máximo disponível: ${product.stock}`);
        return;
      }
      const updated = [...cart];
      updated[existingIndex].quantity += 1;
      setCart(updated);
    } else {
      if (product.stock < 1) {
        Alert.alert('Produto Esgotado', 'Este item não possui estoque disponível');
        return;
      }
      setCart([...cart, { product, quantity: 1 }]);
    }
    setIsProductPickerOpen(false);
  };

  const handleUpdateQuantity = (productId: string, delta: number) => {
    const updated = cart
      .map((item) => {
        if (item.product.id === productId) {
          const newQty = item.quantity + delta;
          if (newQty > item.product.stock) {
            Alert.alert('Estoque Insuficiente', `Estoque máximo: ${item.product.stock}`);
            return item;
          }
          return { ...item, quantity: newQty };
        }
        return item;
      })
      .filter((item) => item.quantity > 0);

    setCart(updated);
  };

  const handleRemoveItem = (productId: string) => {
    setCart(cart.filter((i) => i.product.id !== productId));
  };

  const subtotalCents = cart.reduce((sum, item) =>
    sum + Math.round(Number((item.product.price * item.quantity).toFixed(2)) * 100), 0);
  let feeCents = 0;
  if (cardPayment && cart.length > 0) {
    if (cardFee?.mode === 'FIXED') feeCents = cardFee.value;
    if (cardFee?.mode === 'PERCENT') feeCents = Math.round(subtotalCents * cardFee.value / 10_000);
  }
  if (samePayment) feeCents = editingSale.cardFeeCents ?? 0;
  const totalCents = samePayment ? Math.round(editingSale.totalAmount * 100) : subtotalCents + feeCents;
  const waitingForFee = cardPayment && !samePayment && !cardFee;

  // REGISTRAR VENDA (ENVIO AO BANCO DE DADOS)
  const handleRegisterSale = async () => {
    if (isSubmitting || waitingForFee) return;
    // Validação de Cliente
    if (clientMode === 'existing' && !selectedClient) {
      Alert.alert('Atenção', 'Selecione um cliente para a venda');
      return;
    }
    if (clientMode === 'new' && (!newClientName || newClientName.trim().length === 0)) {
      Alert.alert('Atenção', 'Informe ao menos o nome do novo cliente');
      return;
    }

    // Validação de Produtos
    if (cart.length === 0) {
      Alert.alert('Carrinho Vazio', 'Adicione pelo menos um produto para registrar a venda');
      return;
    }

    try {
      setIsSubmitting(true);

      const payload: any = {
        items: cart.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
        })),
        paymentMethod,
        expectedTotalCents: cardPayment ? totalCents : undefined,
        expectedUpdatedAt: editingSale?.updatedAt,
        notes: notes || undefined,
      };

      if (clientMode === 'existing') {
        payload.clientId = selectedClient!.id;
      } else {
        payload.newClient = {
          name: newClientName.trim(),
          phone: newClientPhone ? newClientPhone.trim() : undefined,
          document: newClientDoc ? newClientDoc.trim() : undefined,
          address: newClientAddress ? newClientAddress.trim() : undefined,
        };
      }

      // Envia requisição para a API
      if (editingSale) {
        const updated = await mobileApi.updateSale(editingSale.id, payload);
        if (editingSale.status === 'COMPLETED' && updated.status === 'PENDING_PAYMENT') {
          Alert.alert('Venda atualizada', 'A venda voltou a aguardar confirmação de pagamento.');
        }
        navigation.goBack();
        return;
      }
      const response = await mobileApi.createSale(payload);

      // Exibe sucesso
      setSuccessSale(response);
    } catch (err: any) {
      if (err instanceof SessionExpiredError) return;
      if (err instanceof RequestError && err.status === 409) {
        setCardFee(null);
        setFeeAttempt((attempt) => attempt + 1);
        try {
          const products = (await mobileApi.getProducts()).map(productForCart);
          setAllProducts(products);
          const updates = new Map(products.map((product) => [product.id, product]));
          setCart((items) => items.map((item) => ({ ...item, product: updates.get(item.product.id) ?? item.product })));
        } catch (refreshError) {
          if (refreshError instanceof SessionExpiredError) return;
        }
      }
      Alert.alert('Erro ao Registrar', err.message || 'Falha ao registrar venda');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForNewSale = () => {
    setSuccessSale(null);
    setCart([]);
    setSelectedClient(null);
    setNewClientName('');
    setNewClientPhone('');
    setNewClientDoc('');
    setNewClientAddress('');
    setNotes('');
    setPaymentMethod('PIX');
    loadClientsAndProducts();
  };

  const filteredClients = existingClients.filter((c) => {
    const q = clientSearch.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.phone && c.phone.includes(q)) ||
      (c.document && c.document.includes(q))
    );
  });

  const filteredProducts = allProducts.filter((p) => {
    const q = productSearch.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      (p.sku && p.sku.toLowerCase().includes(q))
    );
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>← Voltar</Text>
        </TouchableOpacity>
        <Text style={styles.title}>{editingSale ? 'Editar venda' : 'Registrar Venda'}</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {/* PASSO 1: DADOS DO CLIENTE */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.stepBadge}>
              <Text style={styles.stepText}>1</Text>
            </View>
            <Text style={styles.sectionTitle}>Informações do Cliente</Text>
          </View>

          {/* Seletor: Buscar Cliente ou Novo Cliente */}
          <View style={styles.tabsContainer}>
            <TouchableOpacity
              style={[styles.tabButton, clientMode === 'existing' && styles.tabButtonActive]}
              onPress={() => setClientMode('existing')}
            >
              <Text style={[styles.tabText, clientMode === 'existing' && styles.tabTextActive]}>
                Buscar Cliente Cadastrado
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabButton, clientMode === 'new' && styles.tabButtonActive]}
              onPress={() => setClientMode('new')}
            >
              <Text style={[styles.tabText, clientMode === 'new' && styles.tabTextActive]}>
                + Novo Cliente
              </Text>
            </TouchableOpacity>
          </View>

          {clientMode === 'existing' ? (
            <View>
              {selectedClient ? (
                <View style={styles.selectedClientBox}>
                  <View style={styles.selectedClientInfo}>
                    <Text style={styles.selectedClientName}>{selectedClient.name}</Text>
                    <Text style={styles.selectedClientDetails}>
                      Tel: {selectedClient.phone || 'Sem telefone'} {selectedClient.document ? `• Doc: ${selectedClient.document}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.changeClientBtn}
                    onPress={() => setSelectedClient(null)}
                  >
                    <Text style={styles.changeClientText}>Alterar</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  <TextInput
                    style={styles.input}
                    placeholder="Digite o nome, telefone ou CPF do cliente..."
                    placeholderTextColor="#64748b"
                    value={clientSearch}
                    onChangeText={setClientSearch}
                  />

                  {filteredClients.length > 0 && (
                    <View style={styles.clientResultsBox}>
                      {filteredClients.slice(0, 5).map((cli) => (
                        <TouchableOpacity
                          key={cli.id}
                          style={styles.clientResultItem}
                          onPress={() => {
                            setSelectedClient(cli);
                            setClientSearch('');
                          }}
                        >
                          <Text style={styles.clientResultName}>{cli.name}</Text>
                          <Text style={styles.clientResultSub}>
                            {cli.phone || 'Sem telefone'} {cli.city ? `• ${cli.city}` : ''}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </View>
          ) : (
            /* Formulário para cadastrar cliente na hora */
            <View style={styles.newClientForm}>
              <Text style={styles.label}>NOME DO CLIENTE *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: João da Silva"
                placeholderTextColor="#64748b"
                value={newClientName}
                onChangeText={setNewClientName}
              />

              <View style={styles.row}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.label}>TELEFONE / WHATSAPP</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="(11) 99999-9999"
                    placeholderTextColor="#64748b"
                    value={newClientPhone}
                    onChangeText={setNewClientPhone}
                    keyboardType="phone-pad"
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>CPF OU CNPJ</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="000.000.000-00"
                    placeholderTextColor="#64748b"
                    value={newClientDoc}
                    onChangeText={setNewClientDoc}
                  />
                </View>
              </View>

              <Text style={styles.label}>ENDEREÇO (OPCIONAL)</Text>
              <TextInput
                style={styles.input}
                placeholder="Rua, número e bairro"
                placeholderTextColor="#64748b"
                value={newClientAddress}
                onChangeText={setNewClientAddress}
              />
            </View>
          )}
        </View>

        {/* PASSO 2: PRODUTOS DESEJADOS */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderBetween}>
            <View style={styles.sectionHeader}>
              <View style={styles.stepBadge}>
                <Text style={styles.stepText}>2</Text>
              </View>
              <Text style={styles.sectionTitle}>Produtos da Venda</Text>
            </View>

            <TouchableOpacity
              style={styles.addProductBtn}
              onPress={() => setIsProductPickerOpen(true)}
            >
              <Text style={styles.addProductBtnText}>+ Adicionar Item</Text>
            </TouchableOpacity>
          </View>

          {cart.length === 0 ? (
            <TouchableOpacity
              style={styles.emptyCartBox}
              onPress={() => setIsProductPickerOpen(true)}
            >
              <Text style={styles.emptyCartTitle}>Nenhum produto adicionado ainda</Text>
              <Text style={styles.emptyCartSubtitle}>
                Toque aqui para escolher produtos do catálogo
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.cartItemsList}>
              {cart.map((item) => (
                <View key={item.product.id} style={styles.cartItemRow}>
                  <View style={styles.cartItemInfo}>
                    <Text style={styles.cartItemName}>{item.product.name}</Text>
                    <Text style={styles.cartItemPrice}>
                      {formatCurrency(item.product.price)} cada • Estoque: {item.product.stock}
                    </Text>
                  </View>

                  <View style={styles.quantityControls}>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => handleUpdateQuantity(item.product.id, -1)}
                    >
                      <Text style={styles.qtyBtnText}>-</Text>
                    </TouchableOpacity>

                    <Text style={styles.qtyText}>{item.quantity}</Text>

                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => handleUpdateQuantity(item.product.id, 1)}
                    >
                      <Text style={styles.qtyBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.subtotalBox}>
                    <Text style={styles.subtotalText}>
                      {formatCurrency(item.product.price * item.quantity)}
                    </Text>
                    <TouchableOpacity
                      style={styles.removeBtn}
                      onPress={() => handleRemoveItem(item.product.id)}
                    >
                      <Text style={styles.removeBtnText}>Remover</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* PASSO 3: PAGAMENTO & DETALHES */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.stepBadge}>
              <Text style={styles.stepText}>3</Text>
            </View>
            <Text style={styles.sectionTitle}>Forma de Pagamento</Text>
          </View>

          <View style={styles.paymentMethodsGrid}>
            {[
              { id: 'PIX', label: 'Pix' },
              { id: 'CARTAO_CREDITO', label: 'Cartão de Crédito' },
              { id: 'CARTAO_DEBITO', label: 'Cartão de Débito' },
              { id: 'DINHEIRO', label: 'Dinheiro' },
            ].map((method) => {
              const isSelected = paymentMethod === method.id;
              return (
                <TouchableOpacity
                  key={method.id}
                  style={[styles.paymentBtn, isSelected && styles.paymentBtnActive]}
                  onPress={() => setPaymentMethod(method.id as any)}
                >
                  <Text style={[styles.paymentBtnText, isSelected && styles.paymentBtnTextActive]}>
                    {method.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, { marginTop: 16 }]}>OBSERVAÇÕES (OPCIONAL)</Text>
          <TextInput
            style={[styles.input, { height: 60 }]}
            placeholder="Ex: Entregar amanhã, cliente prefere caixa de presente..."
            placeholderTextColor="#64748b"
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </View>

        {/* RESUMO TOTAL E BOTÃO FINAL DE REGISTRAR */}
        <View style={styles.totalCard}>
          <View style={styles.totalRow}>
            <View>
              <Text style={styles.totalLabel}>TOTAL A PAGAR</Text>
              <Text style={styles.totalItemsCount}>{cart.length} itens no pedido</Text>
            </View>
            <Text style={styles.totalAmount}>{waitingForFee ? '—' : formatCurrency(totalCents / 100)}</Text>
          </View>
          {feeCents > 0 && <Text style={styles.totalItemsCount}>Inclui {formatCurrency(feeCents / 100)} de taxa de cartão</Text>}
          {waitingForFee && (
            cardFeeError ? (
              <TouchableOpacity onPress={() => setFeeAttempt((attempt) => attempt + 1)}>
                <Text style={[styles.totalItemsCount, { textDecorationLine: 'underline' }]}>
                  Não foi possível consultar a taxa. Tentar novamente
                </Text>
              </TouchableOpacity>
            ) : <Text style={styles.totalItemsCount}>Consultando taxa de cartão…</Text>
          )}

          {/* BOTÃO REGISTRAR VENDA */}
          <TouchableOpacity
            style={[styles.registerButton, (isSubmitting || waitingForFee) && styles.registerButtonDisabled]}
            onPress={handleRegisterSale}
            disabled={isSubmitting || waitingForFee}
            activeOpacity={0.85}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.registerButtonText}>{editingSale ? 'SALVAR ALTERAÇÕES' : 'REGISTRAR VENDA'}</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* MODAL DE SELEÇÃO DE PRODUTOS */}
      <Modal
        visible={isProductPickerOpen}
        animationType="slide"
        onRequestClose={() => setIsProductPickerOpen(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Escolha um Produto</Text>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setIsProductPickerOpen(false)}
            >
              <Text style={styles.modalCloseText}>Fechar</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.modalSearchBox}>
            <TextInput
              style={styles.modalSearchInput}
              placeholder="Buscar por nome, SKU ou categoria..."
              placeholderTextColor="#64748b"
              value={productSearch}
              onChangeText={setProductSearch}
            />
          </View>

          <FlatList
            data={filteredProducts}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 16 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.modalProductItem}
                onPress={() => handleAddToCart(item)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalProductName}>{item.name}</Text>
                  <Text style={styles.modalProductCategory}>
                    {item.category} • Estoque: {item.stock} un
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.modalProductPrice}>{formatCurrency(item.price)}</Text>
                  <Text style={styles.modalProductAdd}>+ Adicionar</Text>
                </View>
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </Modal>

      {/* MODAL DE CONFIRMAÇÃO E SUCESSO DA VENDA */}
      <Modal
        visible={Boolean(successSale)}
        transparent
        animationType="fade"
      >
        <View style={styles.successBackdrop}>
          <View style={styles.successCard}>
            <Text style={styles.successTitle}>Venda Registrada com Sucesso!</Text>
            <Text style={styles.successSubtitle}>
              O pedido foi enviado para o banco de dados e já aparece no painel do administrador em tempo real!
            </Text>

            <View style={styles.successSummaryBox}>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Pedido:</Text>
                <Text style={styles.summaryVal}>#{successSale?.saleNumber || 1}</Text>
              </View>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Cliente:</Text>
                <Text style={styles.summaryVal}>{successSale?.client?.name}</Text>
              </View>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Valor Total:</Text>
                <Text style={[styles.summaryVal, { color: '#10b981', fontWeight: '900' }]}>
                  {formatCurrency(successSale?.totalAmount || 0)}
                </Text>
              </View>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Pagamento:</Text>
                <Text style={styles.summaryVal}>{successSale?.paymentMethod}</Text>
              </View>
            </View>

            <View style={styles.successActions}>
              <TouchableOpacity
                style={styles.newSaleBtn}
                onPress={handleResetForNewSale}
              >
                <Text style={styles.newSaleBtnText}>Fazer Nova Venda</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.backHomeBtn}
                onPress={() => {
                  setSuccessSale(null);
                  navigation.navigate('Home');
                }}
              >
                <Text style={styles.backHomeBtnText}>Voltar ao Início</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  backButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#1e293b',
    borderRadius: 10,
  },
  backButtonText: {
    color: '#cbd5e1',
    fontWeight: '700',
    fontSize: 12,
  },
  title: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionCard: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#4f46e5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  stepText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  tabButtonActive: {
    backgroundColor: '#334155',
  },
  tabText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  input: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#ffffff',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 10,
  },
  label: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  row: {
    flexDirection: 'row',
  },
  selectedClientBox: {
    backgroundColor: '#064e3b30',
    borderWidth: 1,
    borderColor: '#059669',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectedClientInfo: {
    flex: 1,
  },
  selectedClientName: {
    color: '#34d399',
    fontSize: 14,
    fontWeight: '800',
  },
  selectedClientDetails: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  changeClientBtn: {
    backgroundColor: '#064e3b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  changeClientText: {
    color: '#34d399',
    fontSize: 11,
    fontWeight: '700',
  },
  clientResultsBox: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  clientResultItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  clientResultName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  clientResultSub: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 2,
  },
  newClientForm: {
    marginTop: 4,
  },
  addProductBtn: {
    backgroundColor: '#4f46e5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  addProductBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  emptyCartBox: {
    padding: 24,
    alignItems: 'center',
    backgroundColor: '#0f172a80',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#33415580',
    borderStyle: 'dashed',
  },
  emptyCartIcon: {
    fontSize: 32,
    marginBottom: 6,
  },
  emptyCartTitle: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCartSubtitle: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 2,
  },
  cartItemsList: {
    gap: 10,
  },
  cartItemRow: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  cartItemInfo: {
    flex: 1,
    marginRight: 8,
  },
  cartItemName: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  cartItemPrice: {
    color: '#94a3b8',
    fontSize: 10,
    marginTop: 2,
  },
  quantityControls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 8,
    padding: 2,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  qtyText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: 'bold',
    paddingHorizontal: 8,
  },
  subtotalBox: {
    alignItems: 'flex-end',
    marginLeft: 10,
  },
  subtotalText: {
    color: '#34d399',
    fontSize: 13,
    fontWeight: '800',
  },
  removeBtn: {
    marginTop: 4,
  },
  removeBtnText: {
    color: '#f87171',
    fontSize: 10,
    fontWeight: '600',
  },
  paymentMethodsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  paymentBtn: {
    flexBasis: '48%',
    backgroundColor: '#0f172a',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  paymentBtnActive: {
    backgroundColor: '#4f46e5',
    borderColor: '#6366f1',
  },
  paymentBtnText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  paymentBtnTextActive: {
    color: '#ffffff',
  },
  totalCard: {
    backgroundColor: '#1e293b',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#4f46e580',
    marginTop: 8,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  totalLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  totalItemsCount: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 2,
  },
  totalAmount: {
    color: '#10b981',
    fontSize: 26,
    fontWeight: '900',
  },
  registerButton: {
    backgroundColor: '#10b981',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#059669',
  },
  registerButtonDisabled: {
    opacity: 0.5,
  },
  registerButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  modalTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  modalCloseBtn: {
    padding: 8,
  },
  modalCloseText: {
    color: '#94a3b8',
    fontWeight: '700',
  },
  modalSearchBox: {
    padding: 16,
  },
  modalSearchInput: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#ffffff',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalProductItem: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalProductName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  modalProductCategory: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  modalProductPrice: {
    color: '#34d399',
    fontSize: 14,
    fontWeight: '800',
  },
  modalProductAdd: {
    color: '#818cf8',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  successBackdrop: {
    flex: 1,
    backgroundColor: '#000000a0',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  successCard: {
    backgroundColor: '#1e293b',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    width: '100%',
    borderWidth: 1,
    borderColor: '#334155',
  },
  successIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#064e3b',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successIconText: {
    fontSize: 32,
  },
  successTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  successSubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  successSummaryBox: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    width: '100%',
    marginVertical: 18,
    borderWidth: 1,
    borderColor: '#334155',
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  summaryLabel: {
    color: '#94a3b8',
    fontSize: 12,
  },
  summaryVal: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  successActions: {
    width: '100%',
    gap: 10,
  },
  newSaleBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  newSaleBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  backHomeBtn: {
    backgroundColor: '#334155',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  backHomeBtnText: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '700',
  },
});
