import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { apiErrorMessage } from '../../utils/apiError';

export const ForgotPasswordScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim()) {
      Alert.alert('Validation Error', 'Please enter your registered email.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/forgot-password', { email: email.trim() });
      Alert.alert('Request Sent', res.data.message, [
        { text: 'OK', onPress: () => navigation.navigate('ResetPassword') },
      ]);
    } catch (err) {
      Alert.alert('Error', apiErrorMessage(err, 'Unable to process password reset request right now.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}>
      <Text style={[styles.heading, { color: colors.textPrimary }]}>Reset Password</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Enter your email address to receive a password reset code.
      </Text>
      <AppInput
        label="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        placeholder="alex@example.com"
      />
      <AppButton title="Send Reset Code" loading={loading} onPress={handleSubmit} />
      <AppButton
        title="I Already Have a Code"
        variant="outline"
        onPress={() => navigation.navigate('ResetPassword')}
        style={{ marginTop: Spacing.sm }}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'center', padding: Spacing.lg },
  heading: { fontSize: 26, fontWeight: '800', marginBottom: 6 },
  subtitle: { fontSize: 14, marginBottom: Spacing.xl },
});
