import React from 'react';
import { FlatList, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppCard } from '../../components/ui/AppCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatLocalDateTime } from '../../utils/date';

export const HistoryScreen: React.FC = () => {
  const { colors } = useTheme();
  const timezone = useSettingsStore((s) => s.timezone);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['financial-history'],
    queryFn: async () => (await apiClient.get('/history')).data,
  });

  if (isLoading) return <LoadingState message="Loading audit history..." />;
  if (isError) return <ErrorState message="Could not load history." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={
          <EmptyState
            title="No Audit History"
            description="All financial edits, repayments, and reasons appear here."
          />
        }
        renderItem={({ item }: any) => (
          <AppCard>
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>
              {item.entityType} • {item.action} {item.fieldName ? `(${item.fieldName})` : ''}
            </Text>
            <Text style={{ color: colors.textPrimary, fontWeight: '600', marginTop: 4 }}>
              Reason: {item.changeReason}
            </Text>
            {!!item.previousValue && (
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                Previous: {item.previousValue}
              </Text>
            )}
            {!!item.newValue && (
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Updated: {item.newValue}
              </Text>
            )}
            <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 4 }}>
              {formatLocalDateTime(item.changedAt, timezone)}
            </Text>
          </AppCard>
        )}
      />
    </View>
  );
};
