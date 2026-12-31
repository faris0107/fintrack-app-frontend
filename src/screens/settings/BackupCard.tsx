import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { ConfirmDialog } from '../../components/ui/StateViews';
import { useRestoreBackup } from '../../hooks/useRestoreBackup';
import { pickBackupFile, shareBackupFile } from '../../services/backupFiles';
import { useSettingsStore } from '../../store/settingsStore';
import { Radii, Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { apiErrorMessage } from '../../utils/apiError';
import { formatLocalDateTime } from '../../utils/date';

const SCHEDULES = [
  { key: 'MANUAL', label: 'Off' },
  { key: 'DAILY', label: 'Daily' },
  { key: 'WEEKLY', label: 'Weekly' },
  { key: 'MONTHLY', label: 'Monthly' },
];

export const BackupCard: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const timezone = useSettingsStore((s) => s.timezone);
  const [stored, setStored] = useState<any>(null);
  const [showAll, setShowAll] = useState(false);

  const config = useQuery({
    queryKey: ['backup-config'],
    queryFn: async () => (await apiClient.get('/backups/config')).data,
  });
  const history = useQuery({
    queryKey: ['backup-history'],
    queryFn: async () => (await apiClient.get('/backups/history')).data,
  });

  const create = useMutation({
    mutationFn: async () => (await apiClient.post('/backups/create', undefined, { timeout: 60000 })).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['backup-history'] });
      Alert.alert('Backup Saved', 'An encrypted copy is on the server. Use Save Copy to keep one yourself too.');
    },
    onError: (err) => Alert.alert('Backup Failed', apiErrorMessage(err, 'Could not create the backup.')),
  });

  const schedule = useMutation({
    mutationFn: async (frequency: string) =>
      (await apiClient.put('/backups/config', { frequency, cloudEnabled: frequency !== 'MANUAL' })).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['backup-config'] }),
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not change the schedule.')),
  });

  const saveCopy = useMutation({
    mutationFn: async (backup: any) => {
      const envelope = (await apiClient.get(`/backups/${backup.id}/file`, { timeout: 60000 })).data;
      await shareBackupFile(backup.fileName, envelope);
    },
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not save the backup file.')),
  });

  const restore = useRestoreBackup();

  const current = config.data?.cloudEnabled ? config.data.frequency : 'MANUAL';
  const backups: any[] = history.data ?? [];

  return (
    <AppCard>
      <Text style={[styles.section, { color: colors.textPrimary }]}>Backup & Restore</Text>
      <AppButton title="Back Up Now" loading={create.isPending} onPress={() => create.mutate()} />

      <Text style={[styles.label, { color: colors.textSecondary }]}>Automatic Backup</Text>
      {config.data ? (
        <View style={styles.chips}>
          {SCHEDULES.map((s) => {
            const active = s.key === (schedule.isPending ? schedule.variables : current);
            return (
              <TouchableOpacity
                key={s.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                disabled={schedule.isPending}
                onPress={() => schedule.mutate(s.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceElevated,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text style={{ color: active ? '#FFFFFF' : colors.textPrimary, fontSize: 13 }}>{s.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
          {config.isError ? 'Could not load the schedule.' : 'Loading...'}
        </Text>
      )}

      <Text style={[styles.label, { color: colors.textSecondary }]}>Saved Backups</Text>
      {backups.length === 0 && (
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
          {history.isError ? 'Could not load your backups.' : history.isLoading ? 'Loading...' : 'None yet.'}
        </Text>
      )}
      {(showAll ? backups : backups.slice(0, 2)).map((b) => (
        <View key={b.id} style={[styles.backup, { borderColor: colors.border }]}>
          <Text style={{ color: colors.textPrimary }}>
            {formatLocalDateTime(b.createdAt, timezone)} • {Math.max(1, Math.round(b.fileSizeBytes / 1024))} KB
          </Text>
          <View style={styles.actions}>
            <AppButton
              title="Save Copy"
              variant="outline"
              loading={saveCopy.isPending && saveCopy.variables?.id === b.id}
              onPress={() => saveCopy.mutate(b)}
              style={styles.flex}
            />
            <AppButton
              title="Restore"
              variant="outline"
              disabled={restore.isPending}
              onPress={() => setStored(b)}
              style={styles.flex}
            />
          </View>
        </View>
      ))}
      {backups.length > 2 && (
        <AppButton
          title={showAll ? 'Show Fewer' : `Show All ${backups.length}`}
          variant="outline"
          onPress={() => setShowAll(!showAll)}
          style={styles.top}
        />
      )}
      <AppButton
        title="Restore From a File"
        variant="outline"
        loading={restore.isPending}
        onPress={() => void pickBackupFile()}
        style={styles.top}
      />

      <ConfirmDialog
        visible={!!stored}
        title="Restore Backup"
        message={`Bring back everything in the backup from ${formatLocalDateTime(
          stored?.createdAt ?? '',
          timezone,
        )} that you have deleted since? Records you still have are not changed.`}
        confirmLabel="Restore"
        onCancel={() => setStored(null)}
        onConfirm={() => {
          restore.mutate({ id: stored.id });
          setStored(null);
        }}
      />
    </AppCard>
  );
};

const styles = StyleSheet.create({
  section: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  label: { fontSize: 13, fontWeight: '600', marginTop: Spacing.md, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Radii.pill, borderWidth: 1 },
  backup: { borderTopWidth: 1, paddingVertical: Spacing.sm },
  actions: { flexDirection: 'row', gap: 8, marginTop: Spacing.sm },
  flex: { flex: 1 },
  top: { marginTop: Spacing.sm },
});
