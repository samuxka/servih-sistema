import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Platform,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileApi, SessionExpiredError } from '../services/api';
import { Product } from '../types';

interface CatalogScreenProps {
  navigation: any;
}

export const CatalogScreen: React.FC<CatalogScreenProps> = ({ navigation }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadCatalog = async () => {
    try {
      setLoading(true);
      const [prods, cats] = await Promise.all([
        mobileApi.getProducts(search || undefined, selectedCategory),
        mobileApi.getCategories()
      ]);
      setProducts(prods);
      setCategories(['Todas', ...cats]);
    } catch (err) {
      if (err instanceof SessionExpiredError) return;
      console.error('Erro ao carregar catálogo:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCatalog();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, selectedCategory]);

  const formatCurrency = (val: number) => {
    return `R$ ${val.toFixed(2).replace('.', ',')}`;
  };

  const handleOpenDetail = (product: Product) => {
    navigation.navigate('ProductDetail', { product });
  };

  const handleSellProduct = (product: Product) => {
    // Navega para a tela de Venda já passando este produto no carrinho inicial!
    navigation.navigate('Sale', { initialProduct: product });
  };

  const renderProduct = ({ item }: { item: Product }) => {
    const isLowStock = item.stock <= 5;
    const imagesCount = item.images && item.images.length > 0 ? item.images.length : (item.imageUrl ? 1 : 0);

    return (
      <TouchableOpacity
        style={styles.productCard}
        onPress={() => handleOpenDetail(item)}
        activeOpacity={0.8}
      >
        <View style={styles.productHeader}>
          {item.imageUrl ? (
            <View style={styles.imageWrapper}>
              <Image source={{ uri: mobileApi.getImageUrl(item.imageUrl) }} style={styles.productImage} />
              {imagesCount > 1 && (
                <View style={styles.photoCountBadge}>
                  <Text style={styles.photoCountText}>{imagesCount} fotos</Text>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.imagePlaceholder}>
              <Text style={styles.imagePlaceholderText}>P</Text>
            </View>
          )}

          <View style={styles.productInfo}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText}>{item.category}</Text>
            </View>
            <Text style={styles.productName} numberOfLines={2}>
              {item.name}
            </Text>
            {item.sku ? <Text style={styles.skuText}>SKU: {item.sku}</Text> : null}
            <Text style={styles.tapToViewText}>Toque para ver detalhes e fotos →</Text>
          </View>
        </View>

        {item.description ? (
          <Text style={styles.productDescription} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}

        <View style={styles.productFooter}>
          <View>
            <Text style={styles.priceLabel}>Preço de Venda</Text>
            <Text style={styles.productPrice}>{formatCurrency(item.price)}</Text>
          </View>

          <View style={styles.stockActionContainer}>
            <View style={[styles.stockBadge, isLowStock && styles.lowStockBadge]}>
              <Text style={[styles.stockText, isLowStock && styles.lowStockText]}>
                {item.stock} un disponíveis
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.sellButton, item.stock <= 0 && styles.sellButtonDisabled]}
              onPress={(e) => {
                e.stopPropagation();
                handleSellProduct(item);
              }}
              disabled={item.stock <= 0}
            >
              <Text style={styles.sellButtonText}>
                {item.stock <= 0 ? 'Esgotado' : '+ Vender'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>← Voltar</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Catálogo de Produtos</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Barra de Busca */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar produto, código ou marca..."
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Categorias em Pílulas */}
      <View style={styles.categoriesContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={categories}
          keyExtractor={(item) => item}
          renderItem={({ item }) => {
            const isSelected = selectedCategory === item;
            return (
              <TouchableOpacity
                style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
                onPress={() => setSelectedCategory(item)}
              >
                <Text
                  style={[
                    styles.categoryPillText,
                    isSelected && styles.categoryPillTextActive,
                  ]}
                >
                  {item}
                </Text>
              </TouchableOpacity>
            );
          }}
          contentContainerStyle={{ paddingHorizontal: 16 }}
        />
      </View>

      {/* Lista de Produtos */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4f46e5" />
          <Text style={styles.loadingText}>Atualizando produtos...</Text>
        </View>
      ) : products.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Nenhum produto encontrado</Text>
          <Text style={styles.emptySubtitle}>Tente buscar por outro termo ou categoria</Text>
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          renderItem={renderProduct}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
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
  searchContainer: {
    padding: 16,
    paddingBottom: 8,
  },
  searchInput: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#ffffff',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#334155',
  },
  categoriesContainer: {
    marginVertical: 8,
  },
  categoryPill: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  categoryPillActive: {
    backgroundColor: '#4f46e5',
    borderColor: '#6366f1',
  },
  categoryPillText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  categoryPillTextActive: {
    color: '#ffffff',
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  productCard: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  productHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  productImage: {
    width: 68,
    height: 68,
    borderRadius: 12,
  },
  imageWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  photoCountBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: '#000000bb',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  photoCountText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  tapToViewText: {
    color: '#818cf8',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
  },
  imagePlaceholder: {
    width: 68,
    height: 68,
    borderRadius: 12,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  imagePlaceholderText: {
    fontSize: 24,
    fontWeight: '900',
    color: '#475569',
  },
  productInfo: {
    flex: 1,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#334155',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  categoryText: {
    color: '#cbd5e1',
    fontSize: 10,
    fontWeight: '700',
  },
  productName: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  skuText: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 2,
    letterSpacing: 0.5,
  },
  productDescription: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 10,
    lineHeight: 16,
  },
  productFooter: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#33415580',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
  },
  productPrice: {
    color: '#34d399',
    fontSize: 17,
    fontWeight: '900',
  },
  stockActionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stockBadge: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  lowStockBadge: {
    backgroundColor: '#78350f40',
  },
  stockText: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '700',
  },
  lowStockText: {
    color: '#f59e0b',
  },
  sellButton: {
    backgroundColor: '#4f46e5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  sellButtonDisabled: {
    backgroundColor: '#475569',
    opacity: 0.5,
  },
  sellButtonText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  emptySubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
});
