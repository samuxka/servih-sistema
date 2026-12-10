import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { CatalogScreen } from './src/screens/CatalogScreen';
import { ProductDetailScreen } from './src/screens/ProductDetailScreen';
import { SaleScreen } from './src/screens/SaleScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';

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
  const [currentScreen, setCurrentScreen] = useState<'Home' | 'Catalog' | 'ProductDetail' | 'Sale' | 'History'>('Home');
  const [routeParams, setRouteParams] = useState<any>({});
  const [screenHistory, setScreenHistory] = useState<('Home' | 'Catalog' | 'ProductDetail' | 'Sale' | 'History')[]>(['Home']);

  const navigation = {
    navigate: (screen: 'Home' | 'Catalog' | 'ProductDetail' | 'Sale' | 'History', params?: any) => {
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
