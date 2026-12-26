import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Platform,
  StatusBar,
  Alert,
  Share
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { mobileApi, SessionExpiredError } from '../services/api';

interface HomeScreenProps {
  navigation: any;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const [salesCount, setSalesCount] = useState(0);
  const [salesTotal, setSalesTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const loadMyStats = async () => {
    try {
      setRefreshing(true);
      const sales = await mobileApi.getMySales(user?.id);
      setSalesCount(sales.length);
      const total = sales.reduce((acc, s) => acc + s.totalAmount, 0);
      setSalesTotal(total);
    } catch (err) {
      if (err instanceof SessionExpiredError) return;
      console.error('Erro ao carregar estatísticas:', err);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadMyStats();
  }, []);

  const [sharingLink, setSharingLink] = useState(false);

  async function shareAffiliateLink() {
    setSharingLink(true);
    try {
      const { url } = await mobileApi.getAffiliateLink();
      await Share.share({ message: `Conheça os produtos Servih: ${url}` });
    } catch (error) {
      if (!(error instanceof SessionExpiredError)) {
        Alert.alert('Link de afiliado', error instanceof Error ? error.message : 'Não foi possível compartilhar o link.');
      }
    } finally {
      setSharingLink(false);
    }
  }

  const formatCurrency = (val: number) => {
    return `R$ ${val.toFixed(2).replace('.', ',')}`;
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadMyStats} tintColor="#4f46e5" />
        }
      >
        {/* Header do Usuário */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Olá, {user?.name?.split(' ')[0]}</Text>
            <Text style={styles.roleText}>Vendedor • Servih Mobile</Text>
          </View>
          <TouchableOpacity style={styles.logoutButton} onPress={logout}>
            <Text style={styles.logoutText}>Sair</Text>
          </TouchableOpacity>
        </View>

        {/* Card de Faturamento do Vendedor */}
        <View style={styles.metricsCard}>
          <Text style={styles.metricsLabel}>Suas Vendas Registradas</Text>
          <Text style={styles.metricsValue}>{formatCurrency(salesTotal)}</Text>
          <View style={styles.metricsBadge}>
            <Text style={styles.metricsBadgeText}>{salesCount} pedidos finalizados</Text>
          </View>
        </View>

        {/* Seção Principal de Ações Rápidas */}
        <Text style={styles.sectionTitle}>Ações Principais</Text>

        {/* BOTÃO EM DESTAQUE: NOVA VENDA */}
        <TouchableOpacity
          style={styles.saleMainButton}
          onPress={() => navigation.navigate('Sale')}
          activeOpacity={0.85}
        >
          <View style={styles.saleButtonContent}>
            <View style={styles.saleIconBox}>
              <Text style={styles.saleIconText}>+</Text>
            </View>
            <View style={styles.saleTextContainer}>
              <Text style={styles.saleButtonTitle}>REGISTRAR VENDA</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* BOTÃO EM DESTAQUE: CATÁLOGO DE PRODUTOS */}
        <TouchableOpacity
          style={styles.catalogButton}
          onPress={() => navigation.navigate('Catalog')}
          activeOpacity={0.85}
        >
          <View style={styles.saleButtonContent}>
            <View style={styles.catalogIconBox}>
              <Text style={styles.catalogIconText}>P</Text>
            </View>
            <View style={styles.saleTextContainer}>
              <Text style={styles.catalogButtonTitle}>CATÁLOGO DE PRODUTOS</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* BOTÃO HISTÓRICO DE VENDAS */}
        <TouchableOpacity
          style={styles.historyButton}
          onPress={() => navigation.navigate('History')}
          activeOpacity={0.85}
        >
          <View style={styles.saleButtonContent}>
            <View style={styles.historyIconBox}>
              <Text style={styles.historyIconText}>H</Text>
            </View>
            <View style={styles.saleTextContainer}>
              <Text style={styles.historyButtonTitle}>Histórico de Pedidos</Text>
            </View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.historyButton} onPress={() => navigation.navigate('Finance')}
          accessibilityRole="button" activeOpacity={0.85}>
          <View style={styles.saleButtonContent}>
            <View style={styles.historyIconBox}>
              <Text style={styles.historyIconText}>$</Text>
            </View>
            <View style={styles.saleTextContainer}>
              <Text style={styles.historyButtonTitle}>Financeiro</Text>
            </View>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.historyButton} onPress={shareAffiliateLink} disabled={sharingLink}
          accessibilityRole="button" accessibilityState={{ busy: sharingLink, disabled: sharingLink }}>
          <Text style={styles.historyButtonTitle}>{sharingLink ? 'Carregando link…' : 'Compartilhar meu link de afiliado'}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0,
  },
  container: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    paddingTop: 10,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffffff',
  },
  roleText: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
    fontWeight: '600',
  },
  logoutButton: {
    backgroundColor: '#334155',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  logoutText: {
    color: '#f87171',
    fontWeight: '700',
    fontSize: 12,
  },
  metricsCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: '#334155',
  },
  metricsLabel: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  metricsValue: {
    fontSize: 32,
    fontWeight: '900',
    color: '#10b981',
    marginVertical: 6,
  },
  metricsBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#064e3b',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metricsBadgeText: {
    color: '#34d399',
    fontSize: 11,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 14,
  },
  saleMainButton: {
    backgroundColor: '#4f46e5',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#6366f1',
  },
  saleButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  saleIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#ffffff20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  saleIconText: {
    fontSize: 20,
    fontWeight: '900',
    color: '#ffffff',
  },
  saleTextContainer: {
    flex: 1,
  },
  saleButtonTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  saleButtonSubtitle: {
    color: '#c7d2fe',
    fontSize: 11,
    marginTop: 2,
    fontWeight: '500',
  },
  catalogButton: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  catalogIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#3b82f620',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  catalogIconText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#60a5fa',
  },
  catalogButtonTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  catalogButtonSubtitle: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  historyButton: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#334155',
  },
  historyIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#10b98120',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  historyIconText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#34d399',
  },
  historyButtonTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  historyButtonSubtitle: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 2,
  },
  infoBox: {
    backgroundColor: '#1e293b80',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#33415580',
  },
  infoTitle: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 4,
  },
  infoText: {
    color: '#94a3b8',
    fontSize: 11,
    lineHeight: 16,
  },
});
