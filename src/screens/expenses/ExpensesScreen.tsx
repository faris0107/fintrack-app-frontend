import React, { useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { AppInput } from '../../components/ui/AppInput';
import { RecordActions } from '../../components/ui/RecordActions';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { scanReceipt } from '../../services/receiptScanner';
import { useReceiptStore } from '../../store/receiptStore';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';
import { dayToIso, FormField, FormValues, isoToDay, localDay } from '../../utils/forms';

const PAGE_SIZE = 30;

export const ExpensesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } =
    useInfiniteQuery({
      queryKey: ['expenses', search],
      queryFn: async ({ pageParam }) =>
        (await apiClient.get('/expenses', { params: { search, page: pageParam, limit: PAGE_SIZE } })).data,
      initialPageParam: 1,
      getNextPageParam: (last: any) => last.nextPage ?? undefined,
      placeholderData: keepPreviousData,
    });
  // An expense added on another device between two pages can appear in both
  const items = useMemo(
    () => [...new Map((data?.pages ?? []).flatMap((p: any) => p.items).map((i: any) => [i.id, i])).values()],
    [data],
  );

  const { data: categories } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: async () => (await apiClient.get('/expenses/categories')).data,
  });

  const { status: scanStatus, receipt, scanId, clear: clearScan } = useReceiptStore();

  const chooseReceipt = () =>
    Alert.alert('Scan Receipt', 'The receipt is read on this phone. The photo is not uploaded or kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Choose Photo', onPress: () => void scanReceipt('gallery') },
      { text: 'Take Photo', onPress: () => void scanReceipt('camera') },
    ]);

  const newExpense = (v: FormValues) => ({
    categoryId: v.category,
    amount: Number(v.amount),
    description: v.description.trim(),
    // Today's expenses keep the actual time; other days only have a date
    transactionDate: v.date === localDay() ? new Date().toISOString() : dayToIso(v.date),
  });

  const fields = (expense?: any): FormField[] => [
    {
      key: 'amount',
      label: 'Amount',
      type: 'amount',
      placeholder: '450',
      initial: expense ? String(expense.amount) : '',
    },
    {
      key: 'description',
      label: 'Description',
      type: 'text',
      placeholder: 'Groceries, Lunch...',
      maxLength: 255,
      initial: expense?.description,
    },
    {
      key: 'date',
      label: 'Date',
      type: 'date',
      initial: expense ? isoToDay(expense.transactionDate) : localDay(),
    },
    {
      key: 'category',
      label: 'Category',
      type: 'choice',
      initial: expense?.categoryId ?? categories?.[0]?.id,
      options: (categories ?? []).map((c: any) => ({ value: c.id, label: c.name })),
    },
  ];

  const showBudgetAlert = (saved: any) => {
    if (saved?.budgetAlerts?.length) {
      const highest = Math.max(...saved.budgetAlerts.map((a: any) => a.thresholdPercent));
      Alert.alert('Budget Threshold Alert', `You have reached ${highest}% of your budget.`);
    }
  };

  if (isLoading) return <LoadingState message="Loading expenses..." />;
  if (isError && !data) return <ErrorState message="Failed to load expenses." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <AddRecord
        buttonTitle="+ Add Expense"
        formTitle="New Expense"
        endpoint="/expenses"
        fields={fields()}
        onSaved={showBudgetAlert}
        toPayload={newExpense}
      />
      {scanStatus === 'ready' && receipt && categories && (
        <AddRecord
          key={scanId}
          initiallyOpen
          buttonTitle=""
          formTitle={receipt.amount ? 'Check Receipt Details' : 'Total Not Found, Please Enter It'}
          endpoint="/expenses"
          fields={fields().map((f) => {
            if (f.key === 'amount') return { ...f, initial: receipt.amount ? String(receipt.amount) : '' };
            if (f.key === 'description') return { ...f, initial: receipt.merchant ?? '' };
            if (f.key === 'date') return { ...f, initial: receipt.date ?? localDay() };
            return f;
          })}
          onSaved={showBudgetAlert}
          onClosed={clearScan}
          toPayload={newExpense}
        />
      )}
      <AppButton
        title="Scan Receipt"
        variant="outline"
        loading={scanStatus === 'working'}
        onPress={chooseReceipt}
        style={{ marginBottom: Spacing.md }}
      />
      <View style={styles.topRow}>
        <AppButton
          title="Budgets"
          variant="outline"
          onPress={() => navigation.navigate('Budgets')}
          style={{ flex: 1 }}
        />
        <AppButton
          title="Recurring"
          variant="outline"
          onPress={() => navigation.navigate('Recurring')}
          style={{ flex: 1 }}
        />
      </View>

      <AppInput
        label="Search Expenses"
        value={search}
        onChangeText={setSearch}
        placeholder="Search by description..."
      />

      <FlatList
        data={items}
        keyExtractor={(item: any) => item.id}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
        }}
        ListFooterComponent={
          hasNextPage ? (
            <AppButton
              title={isFetchNextPageError ? 'Could Not Load More. Try Again' : 'Load More'}
              variant="outline"
              loading={isFetchingNextPage}
              onPress={() => void fetchNextPage()}
            />
          ) : null
        }
        ListEmptyComponent={
          <EmptyState
            title="No Expenses Yet"
            description="Tap '+ Add Expense' to log your daily spending."
          />
        }
        renderItem={({ item }: any) => (
          <AppCard>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 15 }}>
                  {item.description}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                  {item.category?.name} • {formatLocalDate(item.transactionDate, timezone)}
                </Text>
              </View>
              <Text style={{ color: colors.expense, fontWeight: '800', fontSize: 16 }}>
                {formatCurrency(item.amount, currencyCode, currencySymbol)}
              </Text>
            </View>
            <RecordActions
              edit={{
                formTitle: 'Edit Expense',
                endpoint: `/expenses/${item.id}`,
                fields: fields(item),
                toPayload: (v) => ({
                  categoryId: v.category,
                  amount: Number(v.amount),
                  description: v.description.trim(),
                  transactionDate:
                    v.date === isoToDay(item.transactionDate) ? undefined : dayToIso(v.date),
                }),
              }}
              remove={{
                endpoint: `/expenses/${item.id}`,
                title: 'Delete Expense',
                message: `Delete "${item.description}"?`,
              }}
            />
          </AppCard>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', gap: 8, marginBottom: Spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
