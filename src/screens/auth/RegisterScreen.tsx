import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { useAuthStore } from '../../store/authStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

export const RegisterScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const setSession = useAuthStore((s) => s.setSession);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!fullName.trim() || !username.trim() || !email.trim() || password.length < 8) {
      Alert.alert(
        'Validation Error',
        'Fill all fields. Password must be at least 8 characters with uppercase, lowercase, number & symbol.',
      );
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/register', {
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
      });
      await setSession(res.data.user, res.data.accessToken, res.data.refreshToken);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      Alert.alert(
        'Registration Failed',
        Array.isArray(msg) ? msg.join('\n') : msg || err?.message || 'Error creating account',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}>
      <Text style={[styles.heading, { color: colors.textPrimary }]}>Create Account</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Start tracking your personal finances securely
      </Text>

      <AppInput label="Full Name" value={fullName} onChangeText={setFullName} placeholder="Alex Sharma" />
      <AppInput
        label="Username"
        autoCapitalize="none"
        value={username}
        onChangeText={setUsername}
        placeholder="alex_fin"
      />
      <AppInput
        label="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        placeholder="alex@example.com"
      />
      <AppInput
        label="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        placeholder="Min 8 chars, Aa1@"
      />

      <AppButton title="Create Account" loading={loading} onPress={handleRegister} />

      <View style={styles.footer}>
        <Text style={{ color: colors.textSecondary }}>Already have an account? </Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Sign In</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'center', padding: Spacing.lg },
  heading: { fontSize: 28, fontWeight: '800', marginBottom: 6 },
  subtitle: { fontSize: 14, marginBottom: Spacing.xl },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: Spacing.lg },
});
