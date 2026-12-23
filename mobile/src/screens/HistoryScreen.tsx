import React, { useState, useEffect } from 'react';
import {
  Alert,
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileApi, SessionExpiredError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Sale } from '../types';

interface HistoryScreenProps {
  navigation: any;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadHistory = async () => {
    try {
      setLoading(true);
      const data = await mobileApi.getMySales(user?.id);
      setSales(data);
    } catch (err) {
      if (err instanceof SessionExpiredError) return;
      console.error('Erro ao carregar histórico:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const editSale = async (id: string) => {
    setBusy(true);
    try {
      const sale = await mobileApi.getSale(id);
      navigation.navigate('Sale', { editingSale: sale });
    } catch (error) {
      if (!(error instanceof SessionExpiredError)) {
        Alert.alert('Não foi possível abrir a venda', error instanceof Error ? error.message : undefined);
      }
    } finally {
      setBusy(false);
    }
  };

  const deleteSale = (sale: Sale) => {
    Alert.alert('Excluir venda?', 'Os produtos voltarão ao estoque e a venda sairá do financeiro. Se houve cobrança fora do app, providencie o estorno por lá.', [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Excluir venda', style: 'destructive', onPress: async () => {
        setBusy(true);
        try {
          await mobileApi.deleteSale(sale.id);
          setSales((current) => current.filter(({ id }) => id !== sale.id));
        } catch (error) {
          if (!(error instanceof SessionExpiredError)) {
            Alert.alert('Não foi possível excluir a venda', error instanceof Error ? error.message : undefined);
          }
        } finally {
          setBusy(false);
        }
      } }
    ]);
  };

  const formatCurrency = (val: number) => {
    return `R$ ${val.toFixed(2).replace('.', ',')}`;
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>← Voltar</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Minhas Vendas</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={loadHistory}>
          <Text style={styles.refreshText}>↻</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4f46e5" />
          <Text style={styles.loadingText}>Carregando histórico...</Text>
        </View>
      ) : sales.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Nenhuma venda realizada</Text>
          <Text style={styles.emptySubtitle}>
            Toque em "Registrar Venda" na tela inicial para fazer seu primeiro pedido!
          </Text>
        </View>
      ) : (
        <FlatList
          data={sales}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.saleCard}>
              <View style={styles.saleHeader}>
                <View style={styles.orderBadge}>
                  <Text style={styles.orderBadgeText}>Pedido #{item.saleNumber || 1}</Text>
                </View>
                <Text style={styles.saleAmount}>{formatCurrency(item.totalAmount)}</Text>
              </View>

              <Text style={styles.clientName}>Cliente: {item.client?.name}</Text>
              <Text style={styles.saleDate}>{formatDate(item.createdAt)}</Text>
              <Text style={styles.itemsCountText}>
                {item.status === 'COMPLETED' ? 'Pagamento confirmado'
                  : item.status === 'PENDING_PAYMENT' ? 'Aguardando pagamento' : 'Venda cancelada'}
              </Text>

              <View style={styles.itemsDivider} />

              <View style={styles.itemsSummary}>
                <Text style={styles.itemsCountText}>
                  {item.items?.length || 0} produto(s) • Pagamento via {item.paymentMethod}
                </Text>
              </View>
              {(item.status === 'COMPLETED' || item.status === 'PENDING_PAYMENT') && <View style={styles.actions}>
                <TouchableOpacity disabled={busy} onPress={() => void editSale(item.id)} accessibilityRole="button">
                  <Text style={styles.editText}>Editar venda</Text>
                </TouchableOpacity>
                <TouchableOpacity disabled={busy} onPress={() => deleteSale(item)} accessibilityRole="button">
                  <Text style={styles.deleteText}>Excluir venda</Text>
                </TouchableOpacity>
              </View>}
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 20, marginTop: 16 },
  editText: { color: '#a5b4fc', fontWeight: '700' },
  deleteText: { color: '#fca5a5', fontWeight: '700' },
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
  refreshBtn: {
    padding: 6,
  },
  refreshText: {
    color: '#818cf8',
    fontSize: 18,
    fontWeight: 'bold',
  },
  listContent: {
    padding: 16,
  },
  saleCard: {
    backgroundColor: '#1e293b',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  saleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderBadge: {
    backgroundColor: '#334155',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  orderBadgeText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '800',
  },
  saleAmount: {
    color: '#10b981',
    fontSize: 16,
    fontWeight: '900',
  },
  clientName: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  saleDate: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 2,
  },
  itemsDivider: {
    height: 1,
    backgroundColor: '#33415560',
    marginVertical: 10,
  },
  itemsSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  itemsCountText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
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
