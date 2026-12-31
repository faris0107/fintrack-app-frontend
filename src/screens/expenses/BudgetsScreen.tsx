import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AddRecord } from '../../components/ui/AddRecord';
import { AppCard } from '../../components/ui/AppCard';
import { RecordActions } from '../../components/ui/RecordActions';
import { ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';

export const BudgetsScreen: React.FC = () => {
  const { colors } = useTheme();
  const { currencyCode, currencySymbol } = useSettingsStore();
  const now = new Date();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['budgets', now.getUTCFullYear(), now.getUTCMonth() + 1],
    queryFn: async () =>
      (await apiClient.get(`/budgets?year=${now.getUTCFullYear()}&month=${now.getUTCMonth() + 1}`)).data,
  });

  const { data: categories } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: async () => (await apiClient.get('/expenses/categories')).data,
  });

  if (isLoading) return <LoadingState message="Loading monthly budgets..." />;
  if (isError || !data) return <ErrorState message="Could not load budgets." onRetry={refetch} />;

  const s = data.summary;
  const pctColor =
    s.utilizationPercent >= 100
      ? colors.danger
      : s.utilizationPercent >= 80
        ? colors.warning
        : colors.success;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: Spacing.md }}>
      <AddRecord
        buttonTitle={s.overallLimit > 0 ? 'Edit Budget / Add Category Limit' : '+ Set Monthly Budget'}
        formTitle="This Month's Budget"
        endpoint="/budgets"
        fields={[
          {
            key: 'overall',
            label: 'Overall Limit',
            type: 'amount',
            placeholder: '20000',
            initial: s.overallLimit > 0 ? String(s.overallLimit) : '',
          },
          {
            key: 'category',
            label: 'Category Limit',
            type: 'choice',
            optional: true,
            options: (categories ?? []).map((c: any) => ({ value: c.id, label: c.name })),
          },
          {
            key: 'categoryLimit',
            label: 'Limit for This Category',
            type: 'amount',
            placeholder: '5000',
            visibleWhen: (v) => !!v.category,
          },
        ]}
        toPayload={(v) => ({
          year: now.getUTCFullYear(),
          month: now.getUTCMonth() + 1,
          overallLimit: Number(v.overall),
          categoryBudgets: v.category
            ? [{ categoryId: v.category, limitAmount: Number(v.categoryLimit) }]
            : undefined,
        })}
      />
      <AppCard>
        <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Overall Monthly Budget</Text>
        <Text style={{ color: colors.textPrimary, fontSize: 22, fontWeight: '800', marginTop: 4 }}>
          {formatCurrency(s.totalSpent, currencyCode, currencySymbol)} /{' '}
          {formatCurrency(s.overallLimit, currencyCode, currencySymbol)}
        </Text>
        <View style={[styles.barBg, { backgroundColor: colors.surfaceElevated }]}>
          <View
            style={[
              styles.barFill,
              {
                width: `${Math.min(100, s.utilizationPercent)}%`,
                backgroundColor: pctColor,
              },
            ]}
          />
        </View>
        <Text style={{ color: pctColor, fontWeight: '700', marginTop: 6 }}>
          {s.utilizationPercent}% used • Remaining: {formatCurrency(s.remaining, currencyCode, currencySymbol)}
        </Text>
        {data.budget && (
          <RecordActions
            remove={{
              endpoint: `/budgets/${data.budget.id}`,
              title: 'Delete Budget',
              message: "Delete this month's budget and its category limits? Your expenses are kept.",
              label: 'Delete Budget',
            }}
          />
        )}
      </AppCard>

      {(data.categories ?? []).map((cb: any) => (
        <AppCard key={cb.id}>
          <View style={styles.row}>
            <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{cb.categoryName}</Text>
            <Text style={{ color: colors.textSecondary }}>
              {formatCurrency(cb.spentAmount, currencyCode, currencySymbol)} /{' '}
              {formatCurrency(cb.limitAmount, currencyCode, currencySymbol)} ({cb.utilizationPercent}%)
            </Text>
          </View>
        </AppCard>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  barBg: { height: 10, borderRadius: 5, marginTop: 10, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
