import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Dimensions,
  Platform,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileApi } from '../services/api';
import { Product } from '../types';

const { width } = Dimensions.get('window');

interface ProductDetailScreenProps {
  route: { params?: { product?: Product } };
  navigation: any;
}

export const ProductDetailScreen: React.FC<ProductDetailScreenProps> = ({ route, navigation }) => {
  const product: Product | undefined = route?.params?.product;
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  if (!product) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Text style={styles.backButtonText}>← Voltar</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.notFoundContainer}>
          <Text style={styles.notFoundText}>Produto não encontrado</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Lista de imagens do produto
  const images: string[] = product.images && product.images.length > 0
    ? product.images
    : (product.imageUrl ? [product.imageUrl] : []);

  const formatCurrency = (val: number) => {
    return `R$ ${val.toFixed(2).replace('.', ',')}`;
  };

  const handleSell = () => {
    navigation.navigate('Sale', { initialProduct: product });
  };

  const isLowStock = product.stock <= 5;
  const isOutOfStock = product.stock <= 0;

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header Fixo */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>← Voltar</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>Detalhes do Produto</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Galeria de Fotos */}
        <View style={styles.galleryContainer}>
          {images.length > 0 ? (
            <Image
              source={{ uri: mobileApi.getImageUrl(images[selectedImageIndex]) }}
              style={styles.mainImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Text style={styles.imagePlaceholderText}>P</Text>
              <Text style={styles.imagePlaceholderSub}>Sem foto cadastrada</Text>
            </View>
          )}

          {/* Miniaturas de Fotos se houver mais de uma */}
          {images.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbnailsContainer}
            >
              {images.map((img, index) => (
                <TouchableOpacity
                  key={index}
                  onPress={() => setSelectedImageIndex(index)}
                  style={[
                    styles.thumbnailWrapper,
                    selectedImageIndex === index && styles.thumbnailWrapperActive,
                  ]}
                >
                  <Image
                    source={{ uri: mobileApi.getImageUrl(img) }}
                    style={styles.thumbnailImage}
                  />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        {/* Informações Principais do Produto */}
        <View style={styles.contentCard}>
          <View style={styles.badgeRow}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>{product.category}</Text>
            </View>
            <View style={[styles.stockBadge, isLowStock && styles.lowStockBadge]}>
              <Text style={[styles.stockBadgeText, isLowStock && styles.lowStockBadgeText]}>
                {isOutOfStock ? 'Esgotado' : `${product.stock} em estoque`}
              </Text>
            </View>
          </View>

          <Text style={styles.productName}>{product.name}</Text>

          {product.sku ? (
            <Text style={styles.skuText}>Código / SKU: {product.sku}</Text>
          ) : null}

          {/* Preço de Destaque */}
          <View style={styles.priceContainer}>
            <Text style={styles.priceLabel}>Valor Unitário:</Text>
            <Text style={styles.priceValue}>{formatCurrency(product.price)}</Text>
          </View>

          {/* Descrição Detalhada para Apresentação ao Cliente */}
          <View style={styles.sectionDivider} />
          <Text style={styles.sectionTitle}>Descrição & Informações</Text>
          <Text style={styles.descriptionText}>
            {product.description && product.description.trim() !== ''
              ? product.description
              : 'Nenhuma descrição técnica detalhada para este produto.'}
          </Text>

          {/* Fotos Adicionais do Produto no Catálogo */}
          {images.length > 0 && (
            <View style={styles.imagesCountBox}>
              <Text style={styles.imagesCountText}>
                {images.length} {images.length === 1 ? 'foto disponível' : 'fotos disponíveis'} neste item
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Barra Inferior Fixa com Botão de Ação */}
      <View style={styles.bottomBar}>
        <View style={styles.bottomPriceInfo}>
          <Text style={styles.bottomPriceLabel}>Preço</Text>
          <Text style={styles.bottomPriceValue}>{formatCurrency(product.price)}</Text>
        </View>

        <TouchableOpacity
          style={[styles.sellButton, isOutOfStock && styles.sellButtonDisabled]}
          onPress={handleSell}
          disabled={isOutOfStock}
          activeOpacity={0.85}
        >
          <Text style={styles.sellButtonText}>
            {isOutOfStock ? 'Esgotado' : 'Adicionar à Venda'}
          </Text>
        </TouchableOpacity>
      </View>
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
    backgroundColor: '#0f172a',
  },
  backButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#1e293b',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  backButtonText: {
    color: '#cbd5e1',
    fontWeight: '700',
    fontSize: 12,
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  galleryContainer: {
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  mainImage: {
    width: width,
    height: width * 0.85,
    backgroundColor: '#0f172a',
  },
  imagePlaceholder: {
    width: width,
    height: width * 0.7,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imagePlaceholderText: {
    fontSize: 48,
    fontWeight: '900',
    color: '#475569',
  },
  imagePlaceholderSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 6,
    fontWeight: '600',
  },
  thumbnailsContainer: {
    padding: 12,
    gap: 10,
  },
  thumbnailWrapper: {
    width: 60,
    height: 60,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#334155',
    backgroundColor: '#0f172a',
  },
  thumbnailWrapperActive: {
    borderColor: '#4f46e5',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  contentCard: {
    padding: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  categoryBadge: {
    backgroundColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  categoryBadgeText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '700',
  },
  stockBadge: {
    backgroundColor: '#064e3b',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  stockBadgeText: {
    color: '#34d399',
    fontSize: 11,
    fontWeight: '700',
  },
  lowStockBadge: {
    backgroundColor: '#78350f',
  },
  lowStockBadgeText: {
    color: '#fbbf24',
  },
  productName: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 28,
  },
  skuText: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6,
  },
  priceContainer: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 14,
    padding: 16,
    marginTop: 16,
  },
  priceLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  priceValue: {
    color: '#10b981',
    fontSize: 28,
    fontWeight: '900',
    marginTop: 4,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: '#334155',
    marginVertical: 20,
  },
  sectionTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  descriptionText: {
    color: '#cbd5e1',
    fontSize: 14,
    lineHeight: 22,
  },
  imagesCountBox: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#1e293b',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  imagesCountText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  notFoundContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notFoundText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#1e293b',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomPriceInfo: {
    flex: 1,
  },
  bottomPriceLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '700',
  },
  bottomPriceValue: {
    color: '#10b981',
    fontSize: 18,
    fontWeight: '900',
  },
  sellButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#6366f1',
  },
  sellButtonDisabled: {
    backgroundColor: '#334155',
    borderColor: '#475569',
  },
  sellButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
