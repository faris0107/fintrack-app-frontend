import React, { useState } from 'react';
import { Alert, FlatList, Modal, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { AppInput } from '../../components/ui/AppInput';
import { RecordActions } from '../../components/ui/RecordActions';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { apiErrorMessage } from '../../utils/apiError';
import { formatCurrency } from '../../utils/currency';

export const SavingsGoalsScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { currencyCode, currencySymbol } = useSettingsStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['savings-goals'],
    queryFn: async () => (await apiClient.get('/savings')).data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/savings', { title: title.trim(), targetAmount: Number(targetAmount) })).data,
    onSuccess: () => {
      setModalOpen(false);
      setTitle('');
      setTargetAmount('');
      qc.invalidateQueries({ queryKey: ['savings-goals'] });
    },
    onError: (err: any) => Alert.alert('Error', err?.response?.data?.message || 'Could not create goal'),
  });

  const contributeMutation = useMutation({
    mutationFn: async ({ id, amount }: { id: string; amount: number }) =>
      (await apiClient.post(`/savings/${id}/contribute`, { amount })).data,
    onSuccess: () => void qc.invalidateQueries(),
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not add to this goal.')),
  });

  if (isLoading) return <LoadingState message="Loading savings goals..." />;
  if (isError) return <ErrorState message="Failed to load savings goals." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AppButton title="+ New Savings Goal" onPress={() => setModalOpen(true)} style={{ marginBottom: Spacing.md }} />
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={<EmptyState title="No Savings Goals" description="Create an emergency fund or target goal." />}
        renderItem={({ item }: any) => (
          <AppCard>
            <View style={styles.row}>
              <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 16 }}>{item.title}</Text>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>{item.progressPercent}%</Text>
            </View>
            <Text style={{ color: colors.textSecondary, marginTop: 4 }}>
              {formatCurrency(item.currentAmount, currencyCode, currencySymbol)} /{' '}
              {formatCurrency(item.targetAmount, currencyCode, currencySymbol)}
            </Text>
            <View style={[styles.barBg, { backgroundColor: colors.surfaceElevated }]}>
              <View style={[styles.barFill, { width: `${item.progressPercent}%`, backgroundColor: colors.success }]} />
            </View>
            <AppButton
              title="+ Add ₹1,000"
              variant="outline"
              disabled={contributeMutation.isPending}
              onPress={() => contributeMutation.mutate({ id: item.id, amount: 1000 })}
              style={{ marginTop: Spacing.sm }}
            />
            <RecordActions
              remove={{
                endpoint: `/savings/${item.id}`,
                title: 'Delete Savings Goal',
                message: `Delete "${item.title}"?`,
              }}
            />
          </AppCard>
        )}
      />

      <Modal visible={modalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>New Savings Goal</Text>
            <AppInput label="Goal Title" value={title} onChangeText={setTitle} placeholder="Emergency Fund" />
            <AppInput label="Target Amount" keyboardType="numeric" value={targetAmount} onChangeText={setTargetAmount} placeholder="100000" />
            <View style={styles.row}>
              <AppButton title="Cancel" variant="outline" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
              <AppButton title="Create" loading={createMutation.isPending} onPress={() => createMutation.mutate()} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  barBg: { height: 8, borderRadius: 4, marginTop: 8, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { padding: Spacing.lg, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: Spacing.md },
});
