import React, { useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import Share from 'react-native-share';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { RecordActions } from '../../components/ui/RecordActions';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Radii, Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { apiErrorMessage } from '../../utils/apiError';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';
import { shiftMonth } from '../../utils/forms';

interface Invite {
  code: string;
  email: string;
  title: string;
}

/** What the shared ledger covers for one month, as both the owner and the member see it. */
const SharedSpending: React.FC<{ ledgerId: string }> = ({ ledgerId }) => {
  const { colors } = useTheme();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();
  // Without a month the server uses the current one in the owner's timezone
  const [chosen, setChosen] = useState<{ year: number; month: number } | null>(null);

  const { data, isError, refetch } = useQuery({
    queryKey: ['shared-spending', ledgerId, chosen],
    queryFn: async () => (await apiClient.get(`/shared-ledger/${ledgerId}/expenses`, { params: chosen ?? {} })).data,
  });

  if (isError) {
    return <AppButton title="Could Not Load. Try Again" variant="outline" onPress={() => void refetch()} style={styles.top} />;
  }
  if (!data) return <Text style={{ color: colors.textSecondary, marginTop: Spacing.sm }}>Loading...</Text>;

  const money = (value: unknown) => formatCurrency(Number(value), currencyCode, currencySymbol);
  const monthName = formatLocalDate(`${data.year}-${String(data.month).padStart(2, '0')}-15T12:00:00.000Z`).slice(3);
  const overLimit = data.monthlyLimit && data.totalSpent > Number(data.monthlyLimit);

  return (
    <View style={styles.top}>
      <View style={styles.month}>
        <AppButton title="‹" variant="outline" accessibilityLabel="Previous month" onPress={() => setChosen(shiftMonth(data.year, data.month, -1))} />
        <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{monthName}</Text>
        <AppButton title="›" variant="outline" accessibilityLabel="Next month" onPress={() => setChosen(shiftMonth(data.year, data.month, 1))} />
      </View>
      <Text style={{ color: overLimit ? colors.danger : colors.textPrimary, fontWeight: '700', marginVertical: 8 }}>
        Spent {money(data.totalSpent)}
        {data.monthlyLimit ? ` of ${money(data.monthlyLimit)}` : ''}
      </Text>
      {data.items.length === 0 && <Text style={{ color: colors.textSecondary }}>No spending this month.</Text>}
      {data.items.map((e: any) => (
        <View key={e.id} style={styles.expense}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.textPrimary }}>{e.description}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              {e.categoryName} • {formatLocalDate(e.transactionDate, timezone)}
            </Text>
          </View>
          <Text style={{ color: colors.expense, fontWeight: '700' }}>{money(e.amount)}</Text>
        </View>
      ))}
    </View>
  );
};

export const SharedLedgerScreen: React.FC = () => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['shared-ledgers'],
    queryFn: async () => (await apiClient.get('/shared-ledger')).data,
  });
  const { data: categories } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: async () => (await apiClient.get('/expenses/categories')).data,
  });

  const renew = useMutation({
    mutationFn: async (ledger: any) => (await apiClient.post(`/shared-ledger/${ledger.id}/invite-code`)).data,
    onSuccess: (saved, ledger) => {
      setInvite({ code: saved.inviteCode, email: ledger.sharedWithEmail, title: ledger.title });
      void qc.invalidateQueries({ queryKey: ['shared-ledgers'] });
    },
    onError: (err) => Alert.alert('Error', apiErrorMessage(err, 'Could not create a new code.')),
  });

  const sendInvite = async ({ code, email, title }: Invite) => {
    try {
      await Share.open({
        message: `I'd like to share "${title}" with you in FinTrack. Sign in as ${email}, open More > Family Shared Ledger, tap "Join With a Code" and enter ${code}. The code works once, for 7 days.`,
        failOnCancel: false,
      });
    } catch {
      // the code stays on screen
    }
  };

  if (isLoading) return <LoadingState message="Loading shared ledgers..." />;
  if (isError) return <ErrorState message="Could not load shared ledgers." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AddRecord
        buttonTitle="+ Share My Spending"
        formTitle="Share With Family"
        description="They can see the date, description and amount of what you spend, but not change anything. Your notes, income and loans stay private."
        endpoint="/shared-ledger"
        saveLabel="Create Invite"
        fields={[
          { key: 'title', label: 'Title', type: 'text', placeholder: 'Household Groceries', maxLength: 120 },
          { key: 'email', label: 'Their FinTrack Email', type: 'text', input: 'email', maxLength: 255 },
          {
            key: 'category',
            label: 'What to Share',
            type: 'choice',
            options: [
              { value: 'ALL', label: 'All My Spending' },
              ...(categories ?? []).map((c: any) => ({ value: c.id, label: c.name })),
            ],
          },
          { key: 'limit', label: 'Monthly Limit', type: 'amount', optional: true },
        ]}
        toPayload={(v) => ({
          title: v.title.trim(),
          sharedWithEmail: v.email.trim(),
          categoryId: v.category === 'ALL' ? undefined : v.category,
          monthlyLimit: v.limit.trim() ? Number(v.limit) : undefined,
        })}
        onSaved={(saved) =>
          setInvite({ code: saved.inviteCode, email: saved.sharedWithEmail, title: saved.title })
        }
      />
      {invite && (
        <AppCard>
          <Text style={{ color: colors.textSecondary }}>Invite code for {invite.email}</Text>
          <Text selectable style={[styles.code, { color: colors.textPrimary }]}>
            {invite.code}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            Send it to them yourself. It works once, for 7 days, and is not shown again.
          </Text>
          <View style={styles.row}>
            <AppButton title="Done" variant="outline" onPress={() => setInvite(null)} style={styles.flex} />
            <AppButton title="Send Code" onPress={() => void sendInvite(invite)} style={styles.flex} />
          </View>
        </AppCard>
      )}
      <View style={[styles.row, { marginTop: 0, marginBottom: Spacing.md }]}>
        <AddRecord
          compact
          buttonTitle="Join With a Code"
          formTitle="Join a Shared Ledger"
          description="Enter the code your family member sent you."
          endpoint="/shared-ledger/accept"
          saveLabel="Join"
          fields={[{ key: 'code', label: 'Invite Code', type: 'text', input: 'code', maxLength: 32 }]}
          toPayload={(v) => ({ code: v.code.trim() })}
          onSaved={(saved) => setOpenId(saved.id)}
        />
      </View>

      <FlatList
        data={data ?? []}
        keyExtractor={(item: any) => item.id}
        ListEmptyComponent={
          <EmptyState title="No Shared Ledgers" description="Share a spending category with family, or join theirs." />
        }
        renderItem={({ item }: any) => {
          const isOwner = item.role === 'OWNER';
          const pending = item.status === 'PENDING';
          const open = openId === item.id;
          return (
            <AppCard>
              <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 16 }}>{item.title}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                {isOwner ? `Shared with ${item.sharedWithEmail}` : `Shared by ${item.ownerName}`} •{' '}
                {item.categoryName ?? 'All spending'}
                {pending ? ' • Waiting for them to join' : ''}
              </Text>
              {open && <SharedSpending ledgerId={item.id} />}
              <View style={styles.row}>
                <AppButton
                  title={open ? 'Hide Spending' : 'View Spending'}
                  variant="outline"
                  onPress={() => setOpenId(open ? null : item.id)}
                  style={styles.flex}
                />
                {isOwner && pending && (
                  <AppButton
                    title="New Code"
                    variant="outline"
                    loading={renew.isPending && renew.variables?.id === item.id}
                    onPress={() => renew.mutate(item)}
                    style={styles.flex}
                  />
                )}
              </View>
              <RecordActions
                remove={{
                  endpoint: `/shared-ledger/${item.id}`,
                  title: isOwner ? 'Stop Sharing' : 'Leave',
                  message: isOwner
                    ? `Stop sharing "${item.title}" with ${item.sharedWithEmail}?`
                    : `Leave "${item.title}"? You will need a new code to join again.`,
                  label: isOwner ? 'Stop Sharing' : 'Leave',
                }}
              />
            </AppCard>
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginTop: Spacing.sm },
  flex: { flex: 1 },
  top: { marginTop: Spacing.sm },
  month: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  expense: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  code: { fontSize: 24, fontWeight: '800', letterSpacing: 3, marginVertical: 8, borderRadius: Radii.sm },
});
