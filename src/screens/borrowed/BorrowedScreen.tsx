import React, { useState } from 'react';
import { Alert, FlatList, Modal, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { AppInput } from '../../components/ui/AppInput';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';

export const BorrowedScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();
  const [repayModalLoanId, setRepayModalLoanId] = useState<string | null>(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [repayNotes, setRepayNotes] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['borrowed-loans'],
    queryFn: async () => (await apiClient.get('/borrowed')).data,
  });

  const repayMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post(`/borrowed/${repayModalLoanId}/repayments`, {
          amount: Number(repayAmount),
          repaymentDate: new Date().toISOString(),
          notes: repayNotes.trim() || undefined,
        })
      ).data,
    onSuccess: () => {
      setRepayModalLoanId(null);
      setRepayAmount('');
      setRepayNotes('');
      qc.invalidateQueries({ queryKey: ['borrowed-loans'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err: any) => {
      Alert.alert('Repayment Error', err?.response?.data?.message || 'Could not record repayment');
    },
  });

  if (isLoading) return <LoadingState message="Loading borrowed loans..." />;
  if (isError) return <ErrorState message="Failed to load borrowed loans." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={
          <EmptyState title="No Borrowed Money" description="You have no recorded loans taken." />
        }
        renderItem={({ item }: any) => (
          <AppCard>
            <View style={styles.header}>
              <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700' }}>
                {item.personName}
              </Text>
              <Text style={{ color: item.isOverdue ? colors.danger : colors.borrowed, fontWeight: '700' }}>
                {item.isOverdue ? 'OVERDUE' : item.status}
              </Text>
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 4 }}>
              Reason: {item.reason} • Due: {formatLocalDate(item.expectedRepaymentDate, timezone)}
            </Text>
            <View style={styles.balances}>
              <Text style={{ color: colors.textSecondary }}>
                Original: {formatCurrency(item.originalAmount, currencyCode, currencySymbol)}
              </Text>
              <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>
                Remaining: {formatCurrency(item.outstandingBalance, currencyCode, currencySymbol)}
              </Text>
            </View>
            {Number(item.outstandingBalance) > 0 && (
              <AppButton
                title="Record Repayment"
                variant="outline"
                onPress={() => setRepayModalLoanId(item.id)}
                style={{ marginTop: Spacing.sm }}
              />
            )}
          </AppCard>
        )}
      />

      <Modal visible={!!repayModalLoanId} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Record Repayment</Text>
            <AppInput
              label="Repayment Amount"
              keyboardType="numeric"
              value={repayAmount}
              onChangeText={setRepayAmount}
              placeholder="2000"
            />
            <AppInput
              label="Notes (Optional)"
              value={repayNotes}
              onChangeText={setRepayNotes}
              placeholder="Partial UPI payment"
            />
            <View style={styles.actions}>
              <AppButton
                title="Cancel"
                variant="outline"
                onPress={() => setRepayModalLoanId(null)}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Confirm Payment"
                loading={repayMutation.isPending}
                onPress={() => repayMutation.mutate()}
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  balances: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { padding: Spacing.lg, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: Spacing.md },
  actions: { flexDirection: 'row', gap: 12 },
});
