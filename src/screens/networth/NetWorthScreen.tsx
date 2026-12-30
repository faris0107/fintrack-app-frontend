import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppCard } from '../../components/ui/AppCard';
import { AppInput } from '../../components/ui/AppInput';
import { ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';

export const NetWorthScreen: React.FC = () => {
  const { colors } = useTheme();
  const { currencyCode, currencySymbol } = useSettingsStore();
  const [extraBudget, setExtraBudget] = useState('5000');

  const summaryQ = useQuery({
    queryKey: ['net-worth-summary'],
    queryFn: async () => (await apiClient.get('/net-worth/summary')).data,
  });

  const payoffQ = useQuery({
    queryKey: ['net-worth-payoff', extraBudget],
    queryFn: async () =>
      (await apiClient.get(`/net-worth/payoff-plan?monthlyBudget=${Number(extraBudget) || 5000}`)).data,
  });

  if (summaryQ.isLoading || payoffQ.isLoading) {
    return <LoadingState message="Calculating net worth & payoff plan..." />;
  }
  if (summaryQ.isError || !summaryQ.data) {
    return <ErrorState message="Could not load net worth." onRetry={summaryQ.refetch} />;
  }

  const nw = summaryQ.data;
  const plan = payoffQ.data;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: Spacing.md }}>
      <AppCard style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
        <Text style={{ color: '#CCFBF1', fontWeight: '600' }}>Total Net Worth</Text>
        <Text style={{ color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: 4 }}>
          {formatCurrency(nw.netWorth, currencyCode, currencySymbol)}
        </Text>
        <Text style={{ color: '#E2E8F0', fontSize: 12, marginTop: 6 }}>
          Assets: {formatCurrency(nw.totalAssets, currencyCode, currencySymbol)} • Liabilities:{' '}
          {formatCurrency(nw.borrowedPayable, currencyCode, currencySymbol)}
        </Text>
      </AppCard>

      <AppCard>
        <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: 16, marginBottom: 8 }}>
          Debt-Free Payoff Simulator
        </Text>
        <AppInput
          label="Monthly Repayment Budget"
          keyboardType="numeric"
          value={extraBudget}
          onChangeText={setExtraBudget}
        />
        {plan && (
          <View style={{ gap: 8 }}>
            <Text style={{ color: colors.textPrimary, fontWeight: '600' }}>
              Snowball (Smallest First): {plan.snowball.months} months • Interest:{' '}
              {formatCurrency(plan.snowball.totalInterestPaid, currencyCode, currencySymbol)}
            </Text>
            <Text style={{ color: colors.success, fontWeight: '700' }}>
              Avalanche (Highest Interest First): {plan.avalanche.months} months • Interest:{' '}
              {formatCurrency(plan.avalanche.totalInterestPaid, currencyCode, currencySymbol)}
            </Text>
          </View>
        )}
      </AppCard>
    </ScrollView>
  );
};
