import React, { useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppCard } from '../../components/ui/AppCard';
import { AppInput } from '../../components/ui/AppInput';
import { RecordActions } from '../../components/ui/RecordActions';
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
      <AddRecord
        buttonTitle="+ Add Note"
        formTitle="New Note"
        endpoint="/notes"
        fields={[
          { key: 'title', label: 'Title', type: 'text', maxLength: 160 },
          { key: 'content', label: 'Note', type: 'multiline' },
          { key: 'pinned', label: 'Pin this note', type: 'toggle' },
        ]}
        toPayload={(v) => ({
          title: v.title.trim(),
          content: v.content.trim(),
          isPinned: v.pinned === 'true',
        })}
      />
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
            <RecordActions
              edit={{
                formTitle: 'Edit Note',
                endpoint: `/notes/${item.id}`,
                fields: [
                  { key: 'title', label: 'Title', type: 'text', maxLength: 160, initial: item.title },
                  { key: 'content', label: 'Note', type: 'multiline', initial: item.content },
                  { key: 'pinned', label: 'Pin this note', type: 'toggle', initial: String(item.isPinned) },
                ],
                toPayload: (v) => ({
                  title: v.title.trim(),
                  content: v.content.trim(),
                  isPinned: v.pinned === 'true',
                }),
              }}
              remove={{
                endpoint: `/notes/${item.id}`,
                title: 'Delete Note',
                message: `Delete "${item.title}"?`,
              }}
            />
          </AppCard>
        )}
      />
    </View>
  );
};
