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
import { formatCurrency } from '../../utils/currency';

export const InvestmentsScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { currencyCode, currencySymbol } = useSettingsStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [invested, setInvested] = useState('');
  const [currentVal, setCurrentVal] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['investments'],
    queryFn: async () => (await apiClient.get('/investments')).data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post('/investments', {
          title: title.trim(),
          investmentType: 'SIP',
          investedAmount: Number(invested),
          currentValue: Number(currentVal || invested),
        })
      ).data,
    onSuccess: () => {
      setModalOpen(false);
      setTitle('');
      setInvested('');
      setCurrentVal('');
      qc.invalidateQueries({ queryKey: ['investments'] });
      qc.invalidateQueries({ queryKey: ['net-worth-summary'] });
    },
    onError: (err: any) => Alert.alert('Error', err?.response?.data?.message || 'Failed to save'),
  });

  if (isLoading) return <LoadingState message="Loading investments..." />;
  if (isError || !data) return <ErrorState message="Could not load investments." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AppCard style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
        <Text style={{ color: '#CCFBF1', fontSize: 12 }}>Portfolio Value</Text>
        <Text style={{ color: '#FFF', fontSize: 24, fontWeight: '800' }}>
          {formatCurrency(data.totalCurrentValue, currencyCode, currencySymbol)}
        </Text>
        <Text style={{ color: '#E2E8F0', fontSize: 12, marginTop: 4 }}>
          Invested: {formatCurrency(data.totalInvested, currencyCode, currencySymbol)} • Gain:{' '}
          {formatCurrency(data.totalGain, currencyCode, currencySymbol)}
        </Text>
      </AppCard>

      <AppButton title="+ Add SIP / Investment" onPress={() => setModalOpen(true)} style={{ marginBottom: Spacing.md }} />

      <FlatList
        data={data.items ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={<EmptyState title="No Investments" description="Track SIPs, RDs, FDs, and Mutual Funds." />}
        renderItem={({ item }: any) => (
          <AppCard>
            <View style={styles.row}>
              <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{item.title}</Text>
              <Text style={{ color: colors.success, fontWeight: '700' }}>
                {formatCurrency(item.currentValue, currencyCode, currencySymbol)}
              </Text>
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
              {item.investmentType} • Invested: {formatCurrency(item.investedAmount, currencyCode, currencySymbol)}
            </Text>
            <RecordActions
              edit={{
                buttonTitle: 'Update Value',
                formTitle: 'Update Current Value',
                endpoint: `/investments/${item.id}/value`,
                fields: [
                  { key: 'value', label: 'Current Value', type: 'amount', initial: String(item.currentValue) },
                ],
                toPayload: (v) => ({ currentValue: Number(v.value) }),
              }}
              remove={{
                endpoint: `/investments/${item.id}`,
                title: 'Delete Investment',
                message: `Delete "${item.title}"?`,
              }}
            />
          </AppCard>
        )}
      />

      <Modal visible={modalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>New Investment</Text>
            <AppInput label="Title" value={title} onChangeText={setTitle} placeholder="Nifty 50 SIP" />
            <AppInput label="Invested Amount" keyboardType="numeric" value={invested} onChangeText={setInvested} placeholder="50000" />
            <AppInput label="Current Value" keyboardType="numeric" value={currentVal} onChangeText={setCurrentVal} placeholder="56000" />
            <View style={styles.row}>
              <AppButton title="Cancel" variant="outline" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
              <AppButton title="Save" loading={createMutation.isPending} onPress={() => createMutation.mutate()} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { padding: Spacing.lg, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: Spacing.md },
});
