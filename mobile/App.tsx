import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { AppState, View, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { CatalogScreen } from './src/screens/CatalogScreen';
import { ProductDetailScreen } from './src/screens/ProductDetailScreen';
import { SaleScreen } from './src/screens/SaleScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SellerFinanceScreen } from './src/screens/SellerFinanceScreen';

import { mobileApi } from './src/services/api';

type Screen = 'Home' | 'Catalog' | 'ProductDetail' | 'Sale' | 'History' | 'Finance';

function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4f46e5" />
      </View>
    );
  }

  return user ? <SignedInNavigator key={user.id} /> : <LoginScreen />;
}

function SignedInNavigator() {
  const { user } = useAuth();
  useEffect(() => {
    if (user?.role !== 'EMPLOYEE') return;
    let pending = false;
    async function sendPresence() {
      if (pending || AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
      pending = true;
      try { await mobileApi.sendPresence(); } catch { /* Retry on the next interval. */ }
      finally { pending = false; }
    }
    void sendPresence();
    const timer = setInterval(sendPresence, 30_000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sendPresence();
    });
    return () => { clearInterval(timer); listener.remove(); };
  }, [user?.role]);
  const [currentScreen, setCurrentScreen] = useState<Screen>('Home');
  const [routeParams, setRouteParams] = useState<any>({});
  const [screenHistory, setScreenHistory] = useState<Screen[]>(['Home']);

  const navigation = {
    navigate: (screen: Screen, params?: any) => {
      setRouteParams(params || {});
      setScreenHistory((prev) => [...prev, screen]);
      setCurrentScreen(screen);
    },
    goBack: () => {
      setScreenHistory((prev) => {
        if (prev.length <= 1) {
          setCurrentScreen('Home');
          setRouteParams({});
          return ['Home'];
        }
        const updated = [...prev];
        updated.pop(); // Remove atual
        const prevScreen = updated[updated.length - 1] || 'Home';
        setCurrentScreen(prevScreen);
        return updated;
      });
    },
  };

  return (
    <View style={styles.container}>
      {currentScreen === 'Home' && <HomeScreen navigation={navigation} />}
      {currentScreen === 'Catalog' && <CatalogScreen navigation={navigation} />}
      {currentScreen === 'ProductDetail' && (
        <ProductDetailScreen navigation={navigation} route={{ params: routeParams }} />
      )}
      {currentScreen === 'Sale' && (
        <SaleScreen navigation={navigation} route={{ params: routeParams }} />
      )}
      {currentScreen === 'History' && <HistoryScreen navigation={navigation} />}
      {currentScreen === 'Finance' && <SellerFinanceScreen onBack={navigation.goBack} />}
      <StatusBar style="light" />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
