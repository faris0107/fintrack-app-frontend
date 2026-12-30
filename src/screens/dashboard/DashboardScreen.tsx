import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { BarChart, PieChart } from 'react-native-gifted-charts';
import { apiClient } from '../../api/client';
import { AppCard } from '../../components/ui/AppCard';
import { ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Radii, Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { formatLocalDate } from '../../utils/date';

const PERIODS = [
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'last_3_months', label: '3 Months' },
  { key: 'last_6_months', label: '6 Months' },
  { key: 'this_year', label: 'This Year' },
] as const;

export const DashboardScreen: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();
  const [period, setPeriod] = useState<string>('this_month');

  const { data, isLoading, isError, refetch, isRefetching } = useQuery({
    queryKey: ['dashboard-summary', period],
    queryFn: async () => (await apiClient.get(`/dashboard/summary?period=${period}`)).data,
  });

  const forecastQ = useQuery({
    queryKey: ['cashflow-forecast'],
    queryFn: async () => (await apiClient.get('/dashboard/cashflow-forecast')).data,
  });

  if (isLoading) return <LoadingState message="Loading financial dashboard..." />;
  if (isError || !data) {
    return <ErrorState message="Could not load dashboard summary." onRetry={refetch} />;
  }

  const m = data.metrics;
  const barData = [
    { value: m.totalMonthlyIncome, label: 'Income', frontColor: colors.income },
    { value: m.totalMonthlyExpenses, label: 'Expenses', frontColor: colors.expense },
    { value: Math.max(0, m.remainingSalaryBalance), label: 'Balance', frontColor: colors.primary },
  ];

  const pieData = (data.expenseCategoryBreakdown ?? []).map((c: any) => ({
    value: c.total,
    color: c.color,
    text: c.categoryName,
  }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
        {PERIODS.map((p) => (
          <TouchableOpacity
            key={p.key}
            onPress={() => setPeriod(p.key)}
            style={[
              styles.chip,
              {
                backgroundColor: period === p.key ? colors.primary : colors.surface,
                borderColor: colors.border,
              },
            ]}>
            <Text style={{ color: period === p.key ? '#FFF' : colors.textSecondary, fontWeight: '600' }}>
              {p.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <AppCard style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
        <Text style={styles.heroLabel}>Remaining Salary Balance</Text>
        <Text style={styles.heroValue}>
          {formatCurrency(m.remainingSalaryBalance, currencyCode, currencySymbol)}
        </Text>
        {!!forecastQ.data && (
          <Text style={styles.heroSub}>
            Safe-to-Spend Today: {formatCurrency(forecastQ.data.safeToSpendToday, currencyCode, currencySymbol)} ({forecastQ.data.daysRemaining}d left)
          </Text>
        )}
        <View style={styles.heroSubRow}>
          <Text style={styles.heroSub}>
            Salary: {formatCurrency(m.currentMonthSalary, currencyCode, currencySymbol)}
          </Text>
          <Text style={styles.heroSub}>
            Next Salary: {data.upcomingSalaryDate ? formatLocalDate(data.upcomingSalaryDate, timezone) : 'Not set'}
          </Text>
        </View>
      </AppCard>

      <View style={styles.grid}>
        <AppCard style={styles.halfCard}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Total Income</Text>
          <Text style={[styles.metricValue, { color: colors.income }]}>
            {formatCurrency(m.totalMonthlyIncome, currencyCode, currencySymbol)}
          </Text>
        </AppCard>
        <AppCard style={styles.halfCard}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Total Expenses</Text>
          <Text style={[styles.metricValue, { color: colors.expense }]}>
            {formatCurrency(m.totalMonthlyExpenses, currencyCode, currencySymbol)}
          </Text>
        </AppCard>
        <AppCard style={styles.halfCard}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Money Lent</Text>
          <Text style={[styles.metricValue, { color: colors.lent }]}>
            {formatCurrency(m.totalMoneyLent, currencyCode, currencySymbol)}
          </Text>
        </AppCard>
        <AppCard style={styles.halfCard}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Money Borrowed</Text>
          <Text style={[styles.metricValue, { color: colors.borrowed }]}>
            {formatCurrency(m.totalMoneyBorrowed, currencyCode, currencySymbol)}
          </Text>
        </AppCard>
      </View>

      <AppCard>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Income vs Expenses</Text>
        <BarChart data={barData} barWidth={42} spacing={28} roundedTop noOfSections={4} />
      </AppCard>

      {pieData.length > 0 && (
        <AppCard>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Expense Breakdown</Text>
          <View style={{ alignItems: 'center', marginVertical: Spacing.sm }}>
            <PieChart data={pieData} donut radius={80} innerRadius={48} />
          </View>
        </AppCard>
      )}

      <AppCard>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Recent Transactions</Text>
        {(data.recentTransactions ?? []).length === 0 ? (
          <Text style={{ color: colors.textSecondary }}>No transactions in this period.</Text>
        ) : (
          data.recentTransactions.map((tx: any) => (
            <View key={tx.id} style={[styles.rowItem, { borderBottomColor: colors.border }]}>
              <View>
                <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>{tx.description}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                  {tx.category?.name} • {formatLocalDate(tx.transactionDate, timezone)}
                </Text>
              </View>
              <Text style={{ color: colors.expense, fontWeight: '700' }}>
                -{formatCurrency(tx.amount, currencyCode, currencySymbol)}
              </Text>
            </View>
          ))
        )}
      </AppCard>
    </ScrollView>
    {navigation && (
      <TouchableOpacity
        onPress={() => navigation.navigate('Expenses')}
        style={[styles.fab, { backgroundColor: colors.primary }]}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: Spacing.md },
  filterRow: { marginBottom: Spacing.md },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
    marginRight: 8,
  },
  heroLabel: { color: '#CCFBF1', fontSize: 13, fontWeight: '600' },
  heroValue: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', marginVertical: 6 },
  heroSubRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  heroSub: { color: '#E2E8F0', fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  halfCard: { width: '48.5%' },
  metricLabel: { fontSize: 12, fontWeight: '600' },
  metricValue: { fontSize: 17, fontWeight: '800', marginTop: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: Spacing.sm },
  rowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  fabText: { color: '#FFFFFF', fontSize: 28, fontWeight: '700', lineHeight: 30 },
});
