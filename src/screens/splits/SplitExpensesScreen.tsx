import React from 'react';
import { FlatList, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppCard } from '../../components/ui/AppCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';

export const SplitExpensesScreen: React.FC = () => {
  const { colors } = useTheme();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['split-expenses'],
    queryFn: async () => (await apiClient.get('/splits')).data,
  });

  if (isLoading) return <LoadingState message="Loading split expenses..." />;
  if (isError) return <ErrorState message="Failed to load split expenses." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={
          <EmptyState
            title="No Split Expenses"
            description="Split bills automatically create linked Lent/Borrowed records."
          />
        }
        renderItem={({ item }: any) => (
          <AppCard>
            <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 16 }}>
              {item.title}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
              Total: {formatCurrency(item.totalAmount, currencyCode, currencySymbol)} •{' '}
              {formatLocalDate(item.splitDate, timezone)}
            </Text>
            {(item.participants ?? []).map((p: any) => (
              <Text key={p.id} style={{ color: colors.primary, fontSize: 13, marginTop: 4 }}>
                • {p.personName}: {formatCurrency(p.shareAmount, currencyCode, currencySymbol)} ({p.direction})
              </Text>
            ))}
          </AppCard>
        )}
      />
    </View>
  );
};
