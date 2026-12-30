import React, { useState } from 'react';
import { Alert, FlatList, Modal, StyleSheet, Text, View } from 'react-native';
import Share from 'react-native-share';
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

export const LentScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();
  const [collectId, setCollectId] = useState<string | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectNotes, setCollectNotes] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['lent-records'],
    queryFn: async () => (await apiClient.get('/lent')).data,
  });

  const collectMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post(`/lent/${collectId}/collections`, {
          amount: Number(collectAmount),
          collectionDate: new Date().toISOString(),
          notes: collectNotes.trim() || undefined,
        })
      ).data,
    onSuccess: () => {
      setCollectId(null);
      setCollectAmount('');
      setCollectNotes('');
      qc.invalidateQueries({ queryKey: ['lent-records'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (err: any) => {
      Alert.alert('Collection Error', err?.response?.data?.message || 'Could not record collection');
    },
  });

  if (isLoading) return <LoadingState message="Loading lent money records..." />;
  if (isError) return <ErrorState message="Failed to load lent records." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={
          <EmptyState title="No Lent Records" description="You have not lent money to anyone yet." />
        }
        renderItem={({ item }: any) => (
          <AppCard>
            <View style={styles.header}>
              <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700' }}>
                {item.personName}
              </Text>
              <Text style={{ color: item.isOverdue ? colors.danger : colors.lent, fontWeight: '700' }}>
                {item.isOverdue ? 'OVERDUE' : item.status}
              </Text>
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 4 }}>
              Reason: {item.reason} • Return: {formatLocalDate(item.expectedReturnDate, timezone)}
            </Text>
            <View style={styles.balances}>
              <Text style={{ color: colors.textSecondary }}>
                Lent: {formatCurrency(item.originalAmount, currencyCode, currencySymbol)}
              </Text>
              <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>
                To Collect: {formatCurrency(item.remainingBalance, currencyCode, currencySymbol)}
              </Text>
            </View>
            {Number(item.remainingBalance) > 0 && (
              <View style={styles.actions}>
                <AppButton
                  title="Record Collection"
                  variant="outline"
                  onPress={() => setCollectId(item.id)}
                  style={{ flex: 1, marginTop: Spacing.sm }}
                />
                <AppButton
                  title="Share"
                  variant="secondary"
                  onPress={async () => {
                    try {
                      const res = await apiClient.get(`/lent/${item.id}/share-summary`);
                      await Share.open({ message: res.data.shareText });
                    } catch {
                      // user cancelled share sheet
                    }
                  }}
                  style={{ marginTop: Spacing.sm }}
                />
              </View>
            )}
          </AppCard>
        )}
      />

      <Modal visible={!!collectId} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Record Collection</Text>
            <AppInput
              label="Collected Amount"
              keyboardType="numeric"
              value={collectAmount}
              onChangeText={setCollectAmount}
              placeholder="2000"
            />
            <AppInput
              label="Notes (Optional)"
              value={collectNotes}
              onChangeText={setCollectNotes}
              placeholder="Received via Bank Transfer"
            />
            <View style={styles.actions}>
              <AppButton
                title="Cancel"
                variant="outline"
                onPress={() => setCollectId(null)}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Confirm Collection"
                loading={collectMutation.isPending}
                onPress={() => collectMutation.mutate()}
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
