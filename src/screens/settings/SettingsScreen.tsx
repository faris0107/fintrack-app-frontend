import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { ConfirmDialog } from '../../components/ui/StateViews';
import { currentFcmToken } from '../../services/fcm';
import { loadAuthTokens } from '../../services/secureStorage';
import { useAuthStore } from '../../store/authStore';
import { ThemeMode, useSettingsStore } from '../../store/settingsStore';
import { Radii, Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { reportSaveError } from '../../utils/apiError';

const THEME_OPTIONS: Array<{ key: ThemeMode; label: string }> = [
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
  { key: 'system', label: 'System' },
];

export const SettingsScreen: React.FC = () => {
  const { colors } = useTheme();
  const logoutLocal = useAuthStore((s) => s.logoutLocal);
  const settings = useSettingsStore();
  const [confirmLogout, setConfirmLogout] = useState(false);

  // The server applies this setting when it sends notifications, so its value wins
  useEffect(() => {
    apiClient
      .get('/users/me')
      .then((res) => {
        const hide = res.data?.settings?.hideNotificationPreviews;
        if (typeof hide === 'boolean') {
          useSettingsStore.getState().updateSettings({ hideNotificationPreviews: hide });
        }
      })
      .catch(() => {
        // offline: keep showing the last known value
      });
  }, []);

  const setHidePreviews = async (hide: boolean) => {
    settings.updateSettings({ hideNotificationPreviews: hide });
    try {
      await apiClient.put('/users/settings', { hideNotificationPreviews: hide });
    } catch (err) {
      if (!reportSaveError(err, 'Could not change this setting.')) {
        settings.updateSettings({ hideNotificationPreviews: !hide });
      }
    }
  };

  const handleBackup = async () => {
    try {
      const res = await apiClient.post('/backups/create');
      Alert.alert('Backup Created', `Encrypted snapshot saved (${res.data.history.fileName}).`);
    } catch {
      Alert.alert('Backup Failed', 'Could not create encrypted backup.');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: Spacing.md }}>
      <AppCard>
        <Text style={[styles.section, { color: colors.textPrimary }]}>Security & Biometrics</Text>
        <View style={styles.row}>
          <Text style={{ color: colors.textPrimary }}>Enable Biometric / Fingerprint</Text>
          <Switch
            value={settings.biometricEnabled}
            onValueChange={(v) => settings.updateSettings({ biometricEnabled: v })}
          />
        </View>
        {!settings.biometricEnabled && (
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            You will need your password each time the app locks.
          </Text>
        )}
        <View style={styles.row}>
          <Text style={{ color: colors.textPrimary }}>Require Auth on Reopen</Text>
          <Switch
            value={settings.requireAuthOnReopen}
            onValueChange={(v) => settings.updateSettings({ requireAuthOnReopen: v })}
          />
        </View>
        <View style={styles.row}>
          <Text style={{ color: colors.textPrimary }}>Hide Amounts in Notifications</Text>
          <Switch
            value={settings.hideNotificationPreviews}
            onValueChange={setHidePreviews}
          />
        </View>
      </AppCard>

      <AppCard>
        <Text style={[styles.section, { color: colors.textPrimary }]}>Appearance & Currency</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 8 }}>
          Theme Mode
        </Text>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = settings.themeMode === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={async () => {
                  settings.updateSettings({ themeMode: opt.key });
                  try {
                    await apiClient.put('/users/settings', { themeMode: opt.key });
                  } catch {
                    // Local MMKV preference is already saved; backend syncs when online
                  }
                }}
                style={[
                  styles.themeChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceElevated,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text style={{ color: active ? '#FFFFFF' : colors.textPrimary, fontWeight: '600' }}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={{ color: colors.textSecondary, marginTop: 10 }}>
          Active Currency: {settings.currencyCode} ({settings.currencySymbol})
        </Text>
      </AppCard>

      <AppCard>
        <Text style={[styles.section, { color: colors.textPrimary }]}>Backup & Data Protection</Text>
        <AppButton title="Create Encrypted Cloud Backup" onPress={handleBackup} />
      </AppCard>

      <AppButton title="Logout" variant="danger" onPress={() => setConfirmLogout(true)} />

      <ConfirmDialog
        visible={confirmLogout}
        title="Logout"
        message="Are you sure you want to sign out of FinTrack?"
        confirmLabel="Logout"
        destructive
        onCancel={() => setConfirmLogout(false)}
        onConfirm={async () => {
          setConfirmLogout(false);
          try {
            const tokens = await loadAuthTokens();
            await apiClient.post('/auth/logout', {
              refreshToken: tokens?.refreshToken,
              fcmToken: (await currentFcmToken()) || undefined,
            });
          } catch {
            // proceed with local logout
          }
          await logoutLocal();
        }}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  section: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 6 },
  themeRow: { flexDirection: 'row', gap: 8 },
  themeChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
});
