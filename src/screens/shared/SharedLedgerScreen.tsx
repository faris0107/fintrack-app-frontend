import React, { useState } from 'react';
import { Alert, FlatList, Modal, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { AppInput } from '../../components/ui/AppInput';
import { RecordActions } from '../../components/ui/RecordActions';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

export const SharedLedgerScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [email, setEmail] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['shared-ledgers'],
    queryFn: async () => (await apiClient.get('/shared-ledger')).data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/shared-ledger', { title: title.trim(), sharedWithEmail: email.trim() })).data,
    onSuccess: () => {
      setModalOpen(false);
      setTitle('');
      setEmail('');
      qc.invalidateQueries({ queryKey: ['shared-ledgers'] });
    },
    onError: (err: any) => Alert.alert('Error', err?.response?.data?.message || 'Invite failed'),
  });

  if (isLoading) return <LoadingState message="Loading shared ledgers..." />;
  if (isError) return <ErrorState message="Could not load shared ledgers." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AppButton title="+ Share Household Ledger" onPress={() => setModalOpen(true)} style={{ marginBottom: Spacing.md }} />
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={<EmptyState title="No Shared Ledgers" description="Share a household category or budget with family." />}
        renderItem={({ item }: any) => (
          <AppCard>
            <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 16 }}>{item.title}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
              With: {item.sharedWithEmail} • {item.permission} • {item.status}
            </Text>
            {item.status !== 'REVOKED' && (
              <RecordActions
                remove={{
                  endpoint: `/shared-ledger/${item.id}`,
                  title: 'Stop Sharing',
                  message: `Stop sharing "${item.title}" with ${item.sharedWithEmail}?`,
                  label: 'Stop Sharing',
                }}
              />
            )}
          </AppCard>
        )}
      />

      <Modal visible={modalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Invite Family Member</Text>
            <AppInput label="Ledger Title" value={title} onChangeText={setTitle} placeholder="Household Groceries" />
            <AppInput label="Partner Email" autoCapitalize="none" value={email} onChangeText={setEmail} placeholder="partner@example.com" />
            <View style={styles.row}>
              <AppButton title="Cancel" variant="outline" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
              <AppButton title="Send Invite" loading={createMutation.isPending} onPress={() => createMutation.mutate()} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { padding: Spacing.lg, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: Spacing.md },
});
