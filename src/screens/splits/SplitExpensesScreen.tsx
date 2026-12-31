import React from 'react';
import { Alert, FlatList, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { RecordActions } from '../../components/ui/RecordActions';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { apiErrorMessage } from '../../utils/apiError';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';
import { dayToIso, equalShare, FormField, FormValues, isoToDay, localDay, parseNames } from '../../utils/forms';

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

const billFields = (split?: any): FormField[] => [
  {
    key: 'title',
    label: 'Title',
    type: 'text',
    placeholder: 'Team Dinner',
    maxLength: 160,
    initial: split?.title,
  },
  {
    key: 'total',
    label: 'Total Bill',
    type: 'amount',
    placeholder: '1800',
    initial: split ? String(split.totalAmount) : '',
  },
  { key: 'date', label: 'Date', type: 'date', initial: split ? isoToDay(split.splitDate) : localDay() },
];

const peopleFields = (split?: any): FormField[] => {
  const people: any[] = split?.participants ?? [];
  const iPaid = split ? split.paidByUser : true;
  return [
    { key: 'paidByUser', label: 'I paid the bill', type: 'toggle', initial: String(iPaid) },
    {
      key: 'people',
      label: 'Split With (names, separated by commas)',
      type: 'text',
      placeholder: 'Alex, Priya',
      initial: iPaid ? people.map((p) => p.personName).join(', ') : '',
      visibleWhen: paidByMe,
    },
    {
      key: 'share',
      label: 'Amount Each Person Owes You',
      type: 'amount',
      optional: true,
      placeholder: 'Leave blank to split equally',
      initial: iPaid && people.length ? String(people[0].shareAmount) : '',
      visibleWhen: paidByMe,
    },
    {
      key: 'payer',
      label: 'Who Paid',
      type: 'text',
      placeholder: 'Alex',
      maxLength: 120,
      initial: iPaid ? '' : people[0]?.personName,
      visibleWhen: (v) => !paidByMe(v),
    },
    {
      key: 'myShare',
      label: 'Your Share',
      type: 'amount',
      placeholder: '600',
      initial: iPaid || !people.length ? '' : String(people[0].shareAmount),
      visibleWhen: (v) => !paidByMe(v),
    },
  ];
};

/** People and shares can change until someone has paid, and only if the form can show them. */
function canEditPeople(split: any): boolean {
  const people: any[] = split.participants ?? [];
  const untouched = people.every((p) => Number(p.outstanding) === Number(p.shareAmount));
  const formFits = split.paidByUser
    ? people.every((p) => p.shareAmount === people[0].shareAmount && !p.personName.includes(','))
    : people.length === 1;
  return people.length > 0 && untouched && formFits;
}

const splitPayload = (v: FormValues, participants: Array<{ personName: string; shareAmount: number }>, iPaid: boolean) => ({
  title: v.title.trim(),
  totalAmount: Number(v.total),
  paidByUser: iPaid,
  splitDate: dayToIso(v.date),
  participants,
});

function editForm(split: any) {
  const common = { formTitle: 'Edit Split', endpoint: `/splits/${split.id}` };
  if (canEditPeople(split)) {
    return {
      ...common,
      fields: [...billFields(split), ...peopleFields(split)],
      validate: validateSplit,
      toPayload: (v: FormValues) => splitPayload(v, splitParticipants(v), paidByMe(v)),
    };
  }
  const people = split.participants.map((p: any) => ({
    personName: p.personName,
    shareAmount: Number(p.shareAmount),
  }));
  const owed = people.reduce((sum: number, p: any) => sum + p.shareAmount, 0);
  return {
    ...common,
    fields: billFields(split),
    validate: (v: FormValues): Record<string, string> =>
      Math.round(owed * 100) > Math.round(Number(v.total) * 100) ? { total: 'The shares add up to more than this' } : {},
    toPayload: (v: FormValues) => splitPayload(v, people, split.paidByUser),
  };
}

export const SplitExpensesScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['split-expenses'],
    queryFn: async () => (await apiClient.get('/splits')).data,
  });

  const settle = useMutation({
    mutationFn: async ({ splitId, personId }: { splitId: string; personId: string }) =>
      (await apiClient.post(`/splits/${splitId}/participants/${personId}/settle`)).data,
    onSuccess: () => void qc.invalidateQueries(),
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not mark this share as paid.')),
  });

  const confirmSettle = (split: any, p: any) => {
    const amount = formatCurrency(p.outstanding, currencyCode, currencySymbol);
    Alert.alert(
      'Mark as Paid',
      split.paidByUser ? `Has ${p.personName} paid you ${amount}?` : `Have you paid ${p.personName} ${amount}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Mark as Paid', onPress: () => settle.mutate({ splitId: split.id, personId: p.id }) },
      ],
    );
  };

  if (isLoading) return <LoadingState message="Loading split expenses..." />;
  if (isError) return <ErrorState message="Failed to load split expenses." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AddRecord
        buttonTitle="+ Split an Expense"
        formTitle="Split Expense"
        endpoint="/splits"
        fields={[...billFields(), ...peopleFields()]}
        validate={validateSplit}
        toPayload={(v) => splitPayload(v, splitParticipants(v), paidByMe(v))}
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
              <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
                <Text style={{ flex: 1, color: p.settled ? colors.textSecondary : colors.textPrimary, fontSize: 13 }}>
                  {p.settled
                    ? `${p.personName}: ${formatCurrency(p.shareAmount, currencyCode, currencySymbol)} • Settled`
                    : item.paidByUser
                      ? `${p.personName} owes you ${formatCurrency(p.outstanding, currencyCode, currencySymbol)}`
                      : `You owe ${p.personName} ${formatCurrency(p.outstanding, currencyCode, currencySymbol)}`}
                </Text>
                {!p.settled && (
                  <AppButton
                    title="Mark Paid"
                    variant="outline"
                    disabled={settle.isPending}
                    onPress={() => confirmSettle(item, p)}
                    style={{ paddingVertical: 6 }}
                  />
                )}
              </View>
            ))}
            <RecordActions
              edit={editForm(item)}
              remove={{
                endpoint: `/splits/${item.id}`,
                title: 'Delete Split',
                message: `Delete "${item.title}"? The Lent or Borrowed records it created are deleted too, with any payments on them.`,
              }}
            />
          </AppCard>
        )}
      />
    </View>
  );
};
