import React, { useState } from 'react';
import { Alert, FlatList, Modal, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppCard } from '../../components/ui/AppCard';
import { AppInput } from '../../components/ui/AppInput';
import { RecordActions } from '../../components/ui/RecordActions';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';
import { dayToIso, isoToDay, localDay, optionalText } from '../../utils/forms';

export const SalaryScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();
  const [confirmSalary, setConfirmSalary] = useState<any>(null);
  const [receivedAmount, setReceivedAmount] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['salary-list'],
    queryFn: async () => (await apiClient.get('/salary')).data,
  });

  const confirmMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post(`/salary/${confirmSalary.id}/confirm`, {
          receivedAmount: Number(receivedAmount || confirmSalary.expectedAmount),
          receivedDate: new Date().toISOString(),
        })
      ).data,
    onSuccess: () => {
      setConfirmSalary(null);
      setReceivedAmount('');
      qc.invalidateQueries({ queryKey: ['salary-list'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err: any) => Alert.alert('Error', err?.response?.data?.message || 'Failed to confirm salary'),
  });

  if (isLoading) return <LoadingState message="Loading salary records..." />;
  if (isError) return <ErrorState message="Could not load salary records." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AddRecord
        buttonTitle="+ Add Salary"
        formTitle="New Salary"
        endpoint="/salary"
        fields={[
          { key: 'title', label: 'Title', type: 'text', initial: 'Monthly Salary', maxLength: 120 },
          { key: 'amount', label: 'Expected Amount', type: 'amount', placeholder: '35000' },
          { key: 'date', label: 'Expected Date', type: 'date', initial: localDay() },
          { key: 'recurring', label: 'Repeats every month', type: 'toggle', initial: 'true' },
          { key: 'notes', label: 'Notes', type: 'multiline', optional: true },
        ]}
        toPayload={(v) => ({
          title: v.title.trim(),
          expectedAmount: Number(v.amount),
          expectedDate: dayToIso(v.date),
          isRecurring: v.recurring === 'true',
          recurringDay: Number(v.date.slice(8)),
          notes: optionalText(v.notes),
        })}
      />
      <FlatList
        data={data?.salaries ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={
          <EmptyState title="No Salary Records" description="Add your expected monthly salary." />
        }
        renderItem={({ item }: any) => (
          <AppCard>
            <View style={styles.row}>
              <View>
                <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 16 }}>
                  {item.title}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                  Expected: {formatLocalDate(item.expectedDate, timezone)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: colors.income, fontWeight: '800', fontSize: 16 }}>
                  {formatCurrency(item.receivedAmount ?? item.expectedAmount, currencyCode, currencySymbol)}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 11 }}>{item.status}</Text>
              </View>
            </View>
            {item.status === 'PENDING' && (
              <AppButton
                title="Confirm Salary Received"
                onPress={() => {
                  setConfirmSalary(item);
                  setReceivedAmount(String(item.expectedAmount));
                }}
                style={{ marginTop: Spacing.sm }}
              />
            )}
            <RecordActions
              edit={
                item.status === 'PENDING'
                  ? {
                      formTitle: 'Edit Salary',
                      endpoint: `/salary/${item.id}`,
                      fields: [
                        { key: 'title', label: 'Title', type: 'text', maxLength: 120, initial: item.title },
                        {
                          key: 'amount',
                          label: 'Expected Amount',
                          type: 'amount',
                          initial: String(item.expectedAmount),
                        },
                        {
                          key: 'date',
                          label: 'Expected Date',
                          type: 'date',
                          initial: isoToDay(item.expectedDate),
                        },
                        {
                          key: 'recurring',
                          label: 'Repeats every month',
                          type: 'toggle',
                          initial: String(item.isRecurring),
                        },
                      ],
                      toPayload: (v) => ({
                        title: v.title.trim(),
                        expectedAmount: Number(v.amount),
                        isRecurring: v.recurring === 'true',
                        ...(v.date !== isoToDay(item.expectedDate) && {
                          expectedDate: dayToIso(v.date),
                          recurringDay: Number(v.date.slice(8)),
                        }),
                      }),
                    }
                  : undefined
              }
              remove={{
                endpoint: `/salary/${item.id}`,
                title: 'Delete Salary',
                message:
                  item.status === 'PENDING' && item.isRecurring
                    ? `Delete "${item.title}"? It will stop repeating.`
                    : `Delete "${item.title}"?`,
              }}
            />
          </AppCard>
        )}
      />

      <Modal visible={!!confirmSalary} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
              Confirm Salary Received
            </Text>
            <AppInput
              label="Actual Received Amount"
              keyboardType="numeric"
              value={receivedAmount}
              onChangeText={setReceivedAmount}
            />
            <View style={styles.actions}>
              <AppButton
                title="Cancel"
                variant="outline"
                onPress={() => setConfirmSalary(null)}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Confirm"
                loading={confirmMutation.isPending}
                onPress={() => confirmMutation.mutate()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { padding: Spacing.lg, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: Spacing.md },
  actions: { flexDirection: 'row', gap: 12 },
});
