import React from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppCard } from '../../components/ui/AppCard';
import { RecordActions } from '../../components/ui/RecordActions';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { apiErrorMessage } from '../../utils/apiError';
import { formatLocalDateTime } from '../../utils/date';
import { dayTimeToIso, localDay, optionalText } from '../../utils/forms';

export const RemindersScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const timezone = useSettingsStore((s) => s.timezone);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reminders'],
    queryFn: async () => (await apiClient.get('/reminders')).data,
  });

  const snoozeMutation = useMutation({
    mutationFn: async (id: string) => (await apiClient.post(`/reminders/${id}/snooze`, { minutes: 60 })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reminders'] }),
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not snooze this reminder.')),
  });

  const completeMutation = useMutation({
    mutationFn: async (id: string) => (await apiClient.post(`/reminders/${id}/complete`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reminders'] }),
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not complete this reminder.')),
  });

  if (isLoading) return <LoadingState message="Loading reminders..." />;
  if (isError) return <ErrorState message="Could not load reminders." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AddRecord
        buttonTitle="+ Add Reminder"
        formTitle="New Reminder"
        endpoint="/reminders"
        fields={[
          { key: 'title', label: 'Title', type: 'text', maxLength: 160 },
          { key: 'date', label: 'Date', type: 'date', initial: localDay(1) },
          { key: 'time', label: 'Time (24-hour)', type: 'time', initial: '09:00' },
          { key: 'description', label: 'Description', type: 'multiline', optional: true },
        ]}
        validate={(v): Record<string, string> =>
          new Date(dayTimeToIso(v.date, v.time)) <= new Date() ? { time: 'Choose a time in the future' } : {}
        }
        toPayload={(v) => ({
          reminderType: 'CUSTOM',
          title: v.title.trim(),
          description: optionalText(v.description),
          scheduledAt: dayTimeToIso(v.date, v.time),
        })}
      />
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={
          <EmptyState title="No Reminders" description="Scheduled reminders appear here." />
        }
        renderItem={({ item }: any) => (
          <AppCard>
            <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 15 }}>
              {item.title}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
              {item.reminderType} • {formatLocalDateTime(item.scheduledAt, timezone)} • {item.status}
            </Text>
            {['PENDING', 'SNOOZED', 'SENT'].includes(item.status) && (
              <View style={styles.actions}>
                <AppButton
                  title="Snooze 1h"
                  variant="outline"
                  onPress={() => snoozeMutation.mutate(item.id)}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Complete"
                  onPress={() => completeMutation.mutate(item.id)}
                  style={{ flex: 1 }}
                />
              </View>
            )}
            <RecordActions
              remove={{
                endpoint: `/reminders/${item.id}`,
                title: 'Delete Reminder',
                message: `Delete "${item.title}"?`,
              }}
            />
          </AppCard>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8, marginTop: Spacing.sm },
});
