import React, { useState } from 'react';
import {
  View,
  Image,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL, setCustomApiUrl } from '../services/api';

export const LoginScreen: React.FC = () => {
  const { login, sessionMessage } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('carlos@servih.com');
  const [password, setPassword] = useState('123456');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showConfig, setShowConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(API_BASE_URL);

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Por favor, informe seu e-mail e senha');
      return;
    }

    try {
      setError('');
      setLoading(true);
      await login(email, password);
    } catch (err: any) {
      setError(err.message || 'Falha ao autenticar. Verifique seus dados.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveApiUrl = async () => {
    try {
      await setCustomApiUrl(serverUrl.trim());
      Alert.alert('Sucesso', 'Endereço da API atualizado!');
      setShowConfig(false);
    } catch (e) {
      Alert.alert('Erro', 'Não foi possível salvar o endereço');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, {
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right
      }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Header Decorativo */}
        <View style={styles.header}>
          <View style={styles.iconContainer}>
            <Image source={require('../../assets/servih-logo.png')} style={styles.logo} resizeMode="contain" />
          </View>
          <Text style={styles.title}>SERVIH VENDAS</Text>
          <Text style={styles.subtitle}>Acesso Exclusivo para Funcionários</Text>
        </View>

        {/* Card do Formulário */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Entrar na Conta</Text>
          <Text style={styles.cardSubtitle}>Digite seu e-mail e senha de vendedor</Text>

          {error || sessionMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error || sessionMessage}</Text>
            </View>
          ) : null}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>E-MAIL</Text>
            <TextInput
              style={styles.input}
              placeholder="seu.email@servih.com"
              placeholderTextColor="#94a3b8"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setError('');
              }}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>SENHA</Text>
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor="#94a3b8"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setError('');
              }}
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>Acessar Aplicativo</Text>
            )}
          </TouchableOpacity>

          {/* Atalhos de Preenchimento para Teste Rápido */}
          <View style={styles.quickAccounts}>
            <Text style={styles.quickTitle}>Contas de Teste (Toque para usar):</Text>
            <TouchableOpacity
              style={styles.quickButton}
              onPress={() => {
                setEmail('carlos@servih.com');
                setPassword('123456');
              }}
            >
              <Text style={styles.quickButtonText}>Carlos (carlos@servih.com)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickButton}
              onPress={() => {
                setEmail('mariana@servih.com');
                setPassword('123456');
              }}
            >
              <Text style={styles.quickButtonText}>Mariana (mariana@servih.com)</Text>
            </TouchableOpacity>
          </View>

          {/* Opção para ajustar IP do Servidor */}
          <TouchableOpacity
            style={styles.configToggle}
            onPress={() => setShowConfig(!showConfig)}
          >
            <Text style={styles.configToggleText}>
              {showConfig ? 'Ocultar Configuração de Servidor' : 'Configurar IP do Servidor API'}
            </Text>
          </TouchableOpacity>

          {showConfig && (
            <View style={styles.configBox}>
              <Text style={styles.configLabel}>URL da API Backend:</Text>
              <TextInput
                style={styles.configInput}
                value={serverUrl}
                onChangeText={setServerUrl}
                autoCapitalize="none"
              />
              <Text style={styles.configHint}>
                Dica: Em celular físico na mesma rede Wi-Fi, use:
                http://10.138.61.155:3333/api
              </Text>
              <TouchableOpacity style={styles.saveUrlButton} onPress={handleSaveApiUrl}>
                <Text style={styles.saveUrlText}>Salvar Endereço</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  logo: {
    width: 52,
    height: 52,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 1.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 20,
  },
  errorBox: {
    backgroundColor: '#ef444420',
    borderWidth: 1,
    borderColor: '#ef444460',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#f87171',
    fontSize: 12,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94a3b8',
    marginBottom: 8,
    letterSpacing: 0.8,
  },
  input: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#ffffff',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  button: {
    backgroundColor: '#4f46e5',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#6366f1',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  quickAccounts: {
    marginTop: 24,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  quickTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    marginBottom: 10,
  },
  quickButton: {
    backgroundColor: '#0f172a',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  quickButtonText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
  },
  configToggle: {
    marginTop: 12,
    alignItems: 'center',
  },
  configToggleText: {
    color: '#818cf8',
    fontSize: 11,
    fontWeight: '600',
  },
  configBox: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#0f172a',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  configLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 6,
  },
  configInput: {
    backgroundColor: '#1e293b',
    borderRadius: 8,
    padding: 8,
    color: '#fff',
    fontSize: 12,
    borderWidth: 1,
    borderColor: '#475569',
  },
  configHint: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 6,
  },
  saveUrlButton: {
    backgroundColor: '#475569',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  saveUrlText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
});
