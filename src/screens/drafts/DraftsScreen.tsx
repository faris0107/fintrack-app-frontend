import React from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { parseBankSmsLocally } from '../../services/smsParser';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { apiErrorMessage } from '../../utils/apiError';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';
import { dayToIso, localDay } from '../../utils/forms';

export const DraftsScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['transaction-drafts'],
    queryFn: async () => (await apiClient.get('/drafts')).data,
  });

  const approveMutation = useMutation({
    mutationFn: async (id: string) => (await apiClient.post(`/drafts/${id}/approve`, {})).data,
    // An approved draft becomes an expense, which changes budgets and totals too
    onSuccess: () => void qc.invalidateQueries(),
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not approve this draft.')),
  });

  const dismissMutation = useMutation({
    mutationFn: async (id: string) => (await apiClient.post(`/drafts/${id}/dismiss`, {})).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['transaction-drafts'] }),
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not dismiss this draft.')),
  });
  const busy = approveMutation.isPending || dismissMutation.isPending;

  if (isLoading) return <LoadingState message="Loading pending auto-drafts..." />;
  if (isError) return <ErrorState message="Could not load drafts." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AddRecord
        buttonTitle="+ Paste Bank or UPI SMS"
        formTitle="Draft from SMS"
        endpoint="/drafts"
        fields={[
          {
            key: 'sms',
            label: 'Message',
            type: 'multiline',
            placeholder: 'Rs. 450 debited from A/c XX1234 to Zomato...',
          },
          { key: 'date', label: 'Date', type: 'date', initial: localDay() },
        ]}
        validate={(v): Record<string, string> =>
          parseBankSmsLocally(v.sms)?.draftType === 'EXPENSE'
            ? {}
            : { sms: 'No spending found. Paste a message about money you paid.' }
        }
        toPayload={(v) => ({
          source: 'SMS',
          ...parseBankSmsLocally(v.sms),
          transactionDate: dayToIso(v.date),
        })}
      />
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={
          <EmptyState
            title="No Pending Drafts"
            description="Paste a bank or UPI message and it appears here for your approval."
          />
        }
        renderItem={({ item }: any) => (
          <AppCard>
            <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 15 }}>
              {item.merchantOrTitle}
            </Text>
            <Text style={{ color: colors.expense, fontWeight: '800', marginTop: 2 }}>
              {formatCurrency(item.amount, currencyCode, currencySymbol)}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
              {item.source} • {formatLocalDate(item.transactionDate, timezone)}
            </Text>
            <View style={styles.actions}>
              <AppButton title="Dismiss" variant="outline" disabled={busy} onPress={() => dismissMutation.mutate(item.id)} style={{ flex: 1 }} />
              <AppButton title="Approve" disabled={busy} onPress={() => approveMutation.mutate(item.id)} style={{ flex: 1 }} />
            </View>
          </AppCard>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8, marginTop: Spacing.sm },
});
