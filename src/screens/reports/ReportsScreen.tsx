import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { ErrorState, LoadingState } from '../../components/ui/StateViews';
import { exportReport } from '../../services/reportExport';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';

export const ReportsScreen: React.FC = () => {
  const { colors } = useTheme();
  const { currencyCode, currencySymbol } = useSettingsStore();

  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);

  const handleExport = async (format: 'pdf' | 'excel') => {
    setExporting(format);
    try {
      await exportReport(format);
    } catch {
      Alert.alert('Export Failed', 'Could not create the report. Check your connection and try again.');
    } finally {
      setExporting(null);
    }
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reports-preview'],
    queryFn: async () => (await apiClient.get('/reports/preview')).data,
  });

  if (isLoading) return <LoadingState message="Calculating financial report..." />;
  if (isError || !data) return <ErrorState message="Could not load report preview." onRetry={refetch} />;

  const s = data.summary;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: Spacing.md }}>
      <AppCard>
        <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '800', marginBottom: 8 }}>
          Financial Statement Summary
        </Text>
        <Text style={{ color: colors.income }}>
          Total Income: {formatCurrency(s.totalIncome, currencyCode, currencySymbol)}
        </Text>
        <Text style={{ color: colors.expense, marginTop: 4 }}>
          Total Expenses: {formatCurrency(s.totalExpenses, currencyCode, currencySymbol)}
        </Text>
        <Text style={{ color: colors.primary, fontWeight: '700', marginTop: 4 }}>
          Net Balance: {formatCurrency(s.netBalance, currencyCode, currencySymbol)}
        </Text>
        <Text style={{ color: colors.borrowed, marginTop: 4 }}>
          Outstanding Borrowed: {formatCurrency(s.outstandingBorrowed, currencyCode, currencySymbol)}
        </Text>
        <Text style={{ color: colors.lent, marginTop: 4 }}>
          Outstanding Lent: {formatCurrency(s.outstandingLent, currencyCode, currencySymbol)}
        </Text>
      </AppCard>

      <View style={{ gap: 10 }}>
        <AppButton
          title="Export PDF Report"
          loading={exporting === 'pdf'}
          disabled={!!exporting}
          onPress={() => handleExport('pdf')}
        />
        <AppButton
          title="Export Excel (.xlsx) Report"
          variant="outline"
          loading={exporting === 'excel'}
          disabled={!!exporting}
          onPress={() => handleExport('excel')}
        />
      </View>
    </ScrollView>
  );
};
