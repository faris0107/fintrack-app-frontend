import React from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { ErrorState, LoadingState } from '../../components/ui/StateViews';
import { createDefaultChannels } from '../../services/notifications';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { apiErrorMessage } from '../../utils/apiError';

const BUNDLED_SOUNDS = ['chime_default', 'salary_chime', 'loan_alert', 'collection_ping', 'urgent_alarm'];

export const AlarmSettingsScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: async () => (await apiClient.get('/reminders/preferences')).data,
  });

  const updateMutation = useMutation({
    mutationFn: async (patch: Record<string, unknown>) =>
      (await apiClient.put('/reminders/preferences', patch)).data,
    onSuccess: async (updated) => {
      qc.invalidateQueries({ queryKey: ['notification-preferences'] });
      await createDefaultChannels({
        salary: updated.salarySound,
        borrowed: updated.borrowedSound,
        lent: updated.lentSound,
        custom: updated.customSound,
        overdue: updated.overdueSound,
      });
    },
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not save this setting.')),
  });

  if (isError) return <ErrorState message="Could not load alarm preferences." onRetry={refetch} />;
  if (isLoading || !data) return <LoadingState message="Loading alarm preferences..." />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: Spacing.md }}>
      <AppCard>
        <View style={styles.row}>
          <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>Notification Sound</Text>
          <Switch
            value={data.soundEnabled}
            onValueChange={(v) => updateMutation.mutate({ soundEnabled: v })}
          />
        </View>
        <View style={[styles.row, { marginTop: Spacing.md }]}>
          <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>Vibration</Text>
          <Switch
            value={data.vibrationEnabled}
            onValueChange={(v) => updateMutation.mutate({ vibrationEnabled: v })}
          />
        </View>
      </AppCard>

      <AppCard>
        <Text style={{ color: colors.textPrimary, fontWeight: '700', marginBottom: 8 }}>
          Sound Profiles
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 12 }}>
          Salary: {data.salarySound} • Borrowed: {data.borrowedSound} • Lent: {data.lentSound} •
          Overdue: {data.overdueSound}
        </Text>
        <AppButton
          title="Cycle Default Sound"
          variant="outline"
          onPress={() => {
            const idx = BUNDLED_SOUNDS.indexOf(data.defaultSound);
            const next = BUNDLED_SOUNDS[(idx + 1) % BUNDLED_SOUNDS.length];
            updateMutation.mutate(
              { defaultSound: next },
              { onSuccess: () => Alert.alert('Sound Selected', `Default alarm sound set to "${next}".`) },
            );
          }}
        />
      </AppCard>

      <AppCard>
        <Text style={{ color: colors.warning, fontWeight: '700', marginBottom: 4 }}>
          OS Alarm & Sound Limitations
        </Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
          Android 12+ requires Exact Alarm permission for time-critical reminders, and battery
          optimization/Doze mode may delay notifications. iOS limits pending local notifications to 64
          and restricts custom sounds to bundled audio files (≤30s).
        </Text>
      </AppCard>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
