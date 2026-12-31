import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { apiErrorMessage } from '../../utils/apiError';

export const ResetPasswordScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!code.trim() || !password) {
      Alert.alert('Validation Error', 'Please enter the code from your email and a new password.');
      return;
    }
    if (password !== confirm) {
      Alert.alert('Validation Error', 'The two passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await apiClient.post('/auth/reset-password', { token: code.trim(), newPassword: password });
      Alert.alert('Password Changed', 'Sign in with your new password.', [
        { text: 'OK', onPress: () => navigation.navigate('Login') },
      ]);
    } catch (err) {
      Alert.alert('Error', apiErrorMessage(err, 'Could not reset your password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.scroll}>
      <Text style={[styles.heading, { color: colors.textPrimary }]}>Choose a New Password</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Paste the code from your email. It works for 15 minutes.
      </Text>
      <AppInput label="Reset Code" autoCapitalize="none" autoCorrect={false} value={code} onChangeText={setCode} />
      <AppInput label="New Password" secureTextEntry value={password} onChangeText={setPassword} />
      <AppInput label="Confirm New Password" secureTextEntry value={confirm} onChangeText={setConfirm} />
      <AppButton title="Change Password" loading={loading} onPress={handleSubmit} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'center', padding: Spacing.lg },
  heading: { fontSize: 26, fontWeight: '800', marginBottom: 6 },
  subtitle: { fontSize: 14, marginBottom: Spacing.xl },
});
