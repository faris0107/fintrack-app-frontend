import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { useAuthStore } from '../../store/authStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

export const LoginScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const setSession = useAuthStore((s) => s.setSession);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!identifier.trim() || !password) {
      Alert.alert('Validation Error', 'Please enter your email/username and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/login', {
        identifier: identifier.trim(),
        password,
        platform: Platform.OS,
      });
      await setSession(res.data.user, res.data.accessToken, res.data.refreshToken);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      Alert.alert(
        'Login Failed',
        Array.isArray(msg) ? msg.join('\n') : msg || err?.message || 'Invalid credentials',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.heading, { color: colors.textPrimary }]}>Welcome Back</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Sign in to manage your salary, expenses, and loans
        </Text>

        <AppInput
          label="Email or Username"
          autoCapitalize="none"
          value={identifier}
          onChangeText={setIdentifier}
          placeholder="alex@example.com"
        />
        <AppInput
          label="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
        />

        <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')} style={styles.forgotWrap}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Forgot Password?</Text>
        </TouchableOpacity>

        <AppButton title="Sign In" loading={loading} onPress={handleLogin} />

        <View style={styles.footer}>
          <Text style={{ color: colors.textSecondary }}>Don't have an account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Register')}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Create Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: Spacing.lg },
  heading: { fontSize: 28, fontWeight: '800', marginBottom: 6 },
  subtitle: { fontSize: 14, marginBottom: Spacing.xl },
  forgotWrap: { alignSelf: 'flex-end', marginBottom: Spacing.lg },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: Spacing.lg },
});
