import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { mobileApi, SessionExpiredError } from '../services/api';

type MonthlyCommission = Awaited<ReturnType<typeof mobileApi.getMyMonthlyCommission>>;
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const rateFormat = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 2 });

export function SellerFinanceScreen({ onBack }: { onBack: () => void }) {
  const [report, setReport] = useState<MonthlyCommission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    mobileApi.getMyMonthlyCommission(controller.signal).then((data) => {
      if (!controller.signal.aborted) setReport(data);
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted && !(failure instanceof SessionExpiredError)) {
        setError('Não foi possível carregar sua comissão. Tente novamente.');
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [attempt]);

  const refresh = () => {
    setError('');
    setLoading(true);
    setAttempt((value) => value + 1);
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading && !!report} onRefresh={refresh} tintColor="#a5b4fc" colors={['#4f46e5']} />}>
        <Pressable onPress={onBack} accessibilityRole="button" style={styles.button}>
          <Text style={styles.buttonText}>‹ Voltar</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>Financeiro</Text>

        {loading && !report && <ActivityIndicator accessibilityLabel="Carregando comissão" color="#a5b4fc" />}
        {!!error && (
          <View style={styles.card}>
            <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
            <Pressable onPress={refresh} accessibilityRole="button" style={styles.button}>
              <Text style={styles.buttonText}>Tentar novamente</Text>
            </Pressable>
          </View>
        )}
        {report && (
          <>
            <View style={[styles.card, styles.commissionCard]}>
              <Text style={styles.label}>{monthFormat.format(new Date(report.month + '-01T00:00:00Z'))}</Text>
              <Text style={styles.label}>Comissão estimada do mês</Text>
              <Text style={styles.amount}>
                {report.commissionCents == null ? 'Taxa ainda não definida' : money.format(report.commissionCents / 100)}
              </Text>
            </View>
            <View style={styles.card}>
              <Text style={styles.detail}>{report.salesCount} {report.salesCount === 1 ? 'venda concluída' : 'vendas concluídas'}</Text>
              <Text style={styles.detail}>Base de comissão {money.format(report.commissionBaseCents / 100)}</Text>
              {report.commissionBps != null && (
                <Text style={styles.detail}>Taxa de comissão {rateFormat.format(report.commissionBps / 10_000)}</Text>
              )}
              <Text style={styles.label}>A base inclui os pedidos do mês que já foram pagos, descontadas as taxas de cartão.</Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0f172a' },
  content: { padding: 20, gap: 16 },
  title: { color: '#f8fafc', fontSize: 28, fontWeight: '800' },
  card: { padding: 18, gap: 10, borderRadius: 16, borderWidth: 1, borderColor: '#334155', backgroundColor: '#1e293b' },
  commissionCard: { backgroundColor: '#312e81', borderColor: '#6366f1' },
  label: { color: '#cbd5e1', fontSize: 14 },
  amount: { color: '#fff', fontSize: 28, fontWeight: '800' },
  detail: { color: '#f8fafc', fontSize: 15, fontWeight: '600' },
  error: { color: '#fda4af', fontSize: 14 },
  button: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 10 },
  buttonText: { color: '#c7d2fe', fontSize: 15, fontWeight: '700' },
});
