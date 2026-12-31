import React from 'react';
import { FlatList, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppCard } from '../../components/ui/AppCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';
import { dayToIso, equalShare, FormValues, localDay, parseNames } from '../../utils/forms';

const paidByMe = (v: FormValues) => v.paidByUser === 'true';

function splitParticipants(v: FormValues) {
  if (!paidByMe(v)) return [{ personName: v.payer.trim(), shareAmount: Number(v.myShare) }];
  const names = parseNames(v.people);
  const shareAmount = v.share.trim() ? Number(v.share) : equalShare(Number(v.total), names.length);
  return names.map((personName) => ({ personName, shareAmount }));
}

function validateSplit(v: FormValues): Record<string, string> {
  const people = splitParticipants(v);
  const owed = people.reduce((sum, p) => sum + p.shareAmount, 0);
  if (!people.length) return { people: 'Enter at least one name' };
  if (people.some((p) => p.personName.length > 120)) return { people: 'Names can have up to 120 characters' };
  if (people.some((p) => p.shareAmount <= 0)) return { total: 'Total is too small to split' };
  if (Math.round(owed * 100) > Math.round(Number(v.total) * 100)) {
    return { [paidByMe(v) ? 'share' : 'myShare']: 'Shares add up to more than the total' };
  }
  return {};
}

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
      <AddRecord
        buttonTitle="+ Split an Expense"
        formTitle="Split Expense"
        endpoint="/splits"
        fields={[
          { key: 'title', label: 'Title', type: 'text', placeholder: 'Team Dinner', maxLength: 160 },
          { key: 'total', label: 'Total Bill', type: 'amount', placeholder: '1800' },
          { key: 'date', label: 'Date', type: 'date', initial: localDay() },
          { key: 'paidByUser', label: 'I paid the bill', type: 'toggle', initial: 'true' },
          {
            key: 'people',
            label: 'Split With (names, separated by commas)',
            type: 'text',
            placeholder: 'Alex, Priya',
            visibleWhen: paidByMe,
          },
          {
            key: 'share',
            label: 'Amount Each Person Owes You',
            type: 'amount',
            optional: true,
            placeholder: 'Leave blank to split equally',
            visibleWhen: paidByMe,
          },
          {
            key: 'payer',
            label: 'Who Paid',
            type: 'text',
            placeholder: 'Alex',
            maxLength: 120,
            visibleWhen: (v) => !paidByMe(v),
          },
          {
            key: 'myShare',
            label: 'Your Share',
            type: 'amount',
            placeholder: '600',
            visibleWhen: (v) => !paidByMe(v),
          },
        ]}
        validate={validateSplit}
        toPayload={(v) => ({
          title: v.title.trim(),
          totalAmount: Number(v.total),
          paidByUser: paidByMe(v),
          splitDate: dayToIso(v.date),
          participants: splitParticipants(v),
        })}
      />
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
