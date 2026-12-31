import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../../components/ui/AppButton';
import { authenticateWithBiometrics, checkBiometricSupport } from '../../services/biometrics';
import { useAuthStore } from '../../store/authStore';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

export const BiometricLockScreen: React.FC = () => {
  const { colors } = useTheme();
  const setLocked = useAuthStore((s) => s.setLocked);
  const logoutLocal = useAuthStore((s) => s.logoutLocal);
  const biometricEnabled = useSettingsStore((s) => s.biometricEnabled);
  const [status, setStatus] = useState(
    biometricEnabled
      ? 'Authentication required to access your finances'
      : 'Biometric unlock is turned off. Sign in with your password.',
  );

  const triggerBiometric = async () => {
    try {
      const support = await checkBiometricSupport();
      if (!support.available) {
        setStatus('Biometric authentication is unavailable on this device. Use password instead.');
        return;
      }
      const ok = await authenticateWithBiometrics('Unlock FinTrack');
      if (ok) {
        setLocked(false);
      } else {
        setStatus('Biometric check cancelled or failed. Try again or use password.');
      }
    } catch {
      setStatus('Unable to start biometric prompt. Try again or use password.');
    }
  };

  useEffect(() => {
    if (biometricEnabled) void triggerBiometric();
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>FinTrack Locked</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{status}</Text>
      <View style={styles.actions}>
        {biometricEnabled && <AppButton title="Unlock with Biometrics" onPress={triggerBiometric} />}
        <AppButton
          title={biometricEnabled ? 'Use Password Instead' : 'Sign In with Password'}
          variant={biometricEnabled ? 'outline' : 'primary'}
          onPress={logoutLocal}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: Spacing.lg },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 14, textAlign: 'center', marginTop: 8, marginBottom: Spacing.xl },
  actions: { gap: 12 },
});
