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
  const faceIdEnabled = useSettingsStore((s) => s.faceIdEnabled);
  const [status, setStatus] = useState('Authentication required to access your finances');

  const triggerBiometric = async () => {
    const support = await checkBiometricSupport();
    if (!support.available || (!biometricEnabled && !faceIdEnabled)) {
      setStatus('Biometric authentication is disabled or unavailable. Sign in with password.');
      return;
    }
    const ok = await authenticateWithBiometrics('Unlock FinTrack');
    if (ok) {
      setLocked(false);
    } else {
      setStatus('Biometric check cancelled or failed. Try again or use password.');
    }
  };

  useEffect(() => {
    void triggerBiometric();
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>FinTrack Locked</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{status}</Text>
      <View style={styles.actions}>
        <AppButton title="Unlock with Biometrics" onPress={triggerBiometric} />
        <AppButton title="Use Password Instead" variant="outline" onPress={logoutLocal} />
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
