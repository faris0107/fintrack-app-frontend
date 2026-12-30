import React, { useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppCard } from '../../components/ui/AppCard';
import { AppInput } from '../../components/ui/AppInput';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatLocalDate } from '../../utils/date';

export const NotesScreen: React.FC = () => {
  const { colors } = useTheme();
  const timezone = useSettingsStore((s) => s.timezone);
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['notes', search],
    queryFn: async () => (await apiClient.get(`/notes?search=${encodeURIComponent(search)}`)).data,
  });

  if (isLoading) return <LoadingState message="Loading notes..." />;
  if (isError) return <ErrorState message="Could not load notes." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AppInput label="Search Notes" value={search} onChangeText={setSearch} placeholder="Search..." />
      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={<EmptyState title="No Notes" description="Create financial notes here." />}
        renderItem={({ item }: any) => (
          <AppCard>
            <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 15 }}>
              {item.isPinned ? '📌 ' : ''}
              {item.title}
            </Text>
            <Text style={{ color: colors.textSecondary, marginTop: 4 }}>{item.content}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 6 }}>
              {formatLocalDate(item.noteDate, timezone)}
            </Text>
          </AppCard>
        )}
      />
    </View>
  );
};
