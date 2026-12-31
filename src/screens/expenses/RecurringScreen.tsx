import React from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppCard } from '../../components/ui/AppCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';
import { dayToIso, localDay, optionalText } from '../../utils/forms';

const FREQUENCIES = [
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'BI_MONTHLY', label: 'Every 2 Months' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'HALF_YEARLY', label: 'Half-Yearly' },
  { value: 'YEARLY', label: 'Yearly' },
];

export const RecurringScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['recurring-expenses'],
    queryFn: async () => (await apiClient.get('/recurring')).data,
  });

  const { data: categories } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: async () => (await apiClient.get('/expenses/categories')).data,
  });

  const payMutation = useMutation({
    mutationFn: async ({ occurrenceId, amount }: { occurrenceId: string; amount: number }) =>
      (
        await apiClient.post(`/recurring/occurrences/${occurrenceId}/pay`, {
          paidAmount: amount,
          paidDate: new Date().toISOString(),
        })
      ).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recurring-expenses'] });
      qc.invalidateQueries({ queryKey: ['expenses'] });
    },
    onError: (err: any) => Alert.alert('Error', err?.response?.data?.message || 'Payment failed'),
  });

  if (isLoading) return <LoadingState message="Loading recurring payments..." />;
  if (isError) return <ErrorState message="Failed to load recurring expenses." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AddRecord
        buttonTitle="+ Add Recurring Expense"
        formTitle="New Recurring Expense"
        endpoint="/recurring"
        fields={[
          { key: 'title', label: 'Title', type: 'text', placeholder: 'Rent, Netflix...', maxLength: 120 },
          { key: 'amount', label: 'Amount', type: 'amount', placeholder: '649' },
          {
            key: 'category',
            label: 'Category',
            type: 'choice',
            options: (categories ?? []).map((c: any) => ({ value: c.id, label: c.name })),
          },
          { key: 'frequency', label: 'Repeats', type: 'choice', initial: 'MONTHLY', options: FREQUENCIES },
          { key: 'date', label: 'First Due Date', type: 'date', initial: localDay() },
          { key: 'provider', label: 'Subscription Provider', type: 'text', optional: true, maxLength: 120 },
        ]}
        toPayload={(v) => ({
          title: v.title.trim(),
          amount: Number(v.amount),
          categoryId: v.category,
          frequency: v.frequency,
          startDate: dayToIso(v.date),
          providerName: optionalText(v.provider),
        })}
      />
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={
          <EmptyState
            title="No Recurring Expenses"
            description="Track rent, utilities, and subscriptions here."
          />
        }
        renderItem={({ item }: any) => {
          const nextOcc = item.occurrences?.find((o: any) => o.status === 'SCHEDULED');
          return (
            <AppCard>
              <View style={styles.row}>
                <View>
                  <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 16 }}>
                    {item.title}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {item.frequency} • Next Due: {formatLocalDate(item.nextDueDate, timezone)}
                  </Text>
                </View>
                <Text style={{ color: colors.expense, fontWeight: '800' }}>
                  {formatCurrency(item.amount, currencyCode, currencySymbol)}
                </Text>
              </View>
              {nextOcc && (
                <AppButton
                  title="Mark Scheduled Payment Paid"
                  variant="outline"
                  onPress={() =>
                    payMutation.mutate({
                      occurrenceId: nextOcc.id,
                      amount: Number(nextOcc.scheduledAmount),
                    })
                  }
                  style={{ marginTop: Spacing.sm }}
                />
              )}
            </AppCard>
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
