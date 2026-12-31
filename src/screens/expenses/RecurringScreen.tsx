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
      void qc.invalidateQueries();
    },
    onError: (err: any) => Alert.alert('Error', err?.response?.data?.message || 'Payment failed'),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'pause' | 'resume' }) =>
      (await apiClient.post(`/recurring/${id}/${action}`)).data,
    onSuccess: () => void qc.invalidateQueries(),
    onError: (err: any) => Alert.alert('Error', err?.response?.data?.message || 'Could not update'),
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
          const nextOcc = item.occurrences?.find((o: any) =>
            ['SCHEDULED', 'PARTIALLY_PAID', 'OVERDUE'].includes(o.status),
          );
          return (
            <AppCard>
              <View style={styles.row}>
                <View>
                  <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 16 }}>
                    {item.title}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {item.frequency} •{' '}
                    {item.status === 'ACTIVE'
                      ? `Next Due: ${formatLocalDate(nextOcc?.dueDate ?? item.nextDueDate, timezone)}`
                      : item.status}
                  </Text>
                </View>
                <Text style={{ color: colors.expense, fontWeight: '800' }}>
                  {formatCurrency(item.amount, currencyCode, currencySymbol)}
                </Text>
              </View>
              {nextOcc && item.status === 'ACTIVE' && (
                <AppButton
                  title="Mark Scheduled Payment Paid"
                  variant="outline"
                  loading={payMutation.isPending && payMutation.variables?.occurrenceId === nextOcc.id}
                  onPress={() =>
                    payMutation.mutate({
                      occurrenceId: nextOcc.id,
                      amount:
                        (Math.round(Number(nextOcc.scheduledAmount) * 100) -
                          Math.round(Number(nextOcc.paidAmount) * 100)) /
                        100,
                    })
                  }
                  style={{ marginTop: Spacing.sm }}
                />
              )}
              {['ACTIVE', 'PAUSED'].includes(item.status) && (
                <AppButton
                  title={item.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                  variant="outline"
                  disabled={statusMutation.isPending}
                  onPress={() =>
                    statusMutation.mutate({ id: item.id, action: item.status === 'ACTIVE' ? 'pause' : 'resume' })
                  }
                  style={{ marginTop: Spacing.sm }}
                />
              )}
              <RecordActions
                edit={{
                  buttonTitle: 'Change Amount',
                  formTitle: 'Change Future Amount',
                  endpoint: `/recurring/${item.id}/amount`,
                  fields: [
                    { key: 'amount', label: 'New Amount', type: 'amount', initial: String(item.amount) },
                    { key: 'reason', label: 'Reason', type: 'text', placeholder: 'Price increase', maxLength: 500 },
                  ],
                  toPayload: (v) => ({ newAmount: Number(v.amount), reason: v.reason.trim() }),
                }}
                remove={{
                  endpoint: `/recurring/${item.id}`,
                  title: 'Delete Recurring Expense',
                  message: `Stop and delete "${item.title}"? Payments you already made are kept.`,
                }}
              />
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
