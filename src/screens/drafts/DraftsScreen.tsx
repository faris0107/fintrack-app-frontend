import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';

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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transaction-drafts'] });
      qc.invalidateQueries({ queryKey: ['expenses'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: async (id: string) => (await apiClient.post(`/drafts/${id}/dismiss`, {})).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['transaction-drafts'] }),
  });

  if (isLoading) return <LoadingState message="Loading pending auto-drafts..." />;
  if (isError) return <ErrorState message="Could not load drafts." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={
          <EmptyState
            title="No Pending Drafts"
            description="Parsed UPI/SMS transaction drafts appear here for your approval."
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
              <AppButton title="Dismiss" variant="outline" onPress={() => dismissMutation.mutate(item.id)} style={{ flex: 1 }} />
              <AppButton title="Approve" onPress={() => approveMutation.mutate(item.id)} style={{ flex: 1 }} />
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
