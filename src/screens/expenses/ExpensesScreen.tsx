import React, { useState } from 'react';
import { Alert, FlatList, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { AppButton } from '../../components/ui/AppButton';
import { AppCard } from '../../components/ui/AppCard';
import { AppInput } from '../../components/ui/AppInput';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { useSettingsStore } from '../../store/settingsStore';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';
import { formatCurrency } from '../../utils/currency';
import { reportSaveError } from '../../utils/apiError';
import { formatLocalDate } from '../../utils/date';

export const ExpensesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { currencyCode, currencySymbol, timezone } = useSettingsStore();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCatId, setSelectedCatId] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['expenses', search],
    queryFn: async () => (await apiClient.get(`/expenses?search=${encodeURIComponent(search)}`)).data,
  });

  const { data: categories } = useQuery({
    queryKey: ['expense-categories'],
    queryFn: async () => (await apiClient.get('/expenses/categories')).data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post('/expenses', {
          categoryId: selectedCatId || categories?.[0]?.id,
          amount: Number(amount),
          transactionDate: new Date().toISOString(),
          description: description.trim(),
        })
      ).data,
    onSuccess: (res) => {
      setModalOpen(false);
      setAmount('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['expenses'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
      if (res.budgetAlerts?.length) {
        Alert.alert(
          'Budget Threshold Alert',
          `You have reached ${res.budgetAlerts[0].thresholdPercent}% of your budget.`,
        );
      }
    },
    networkMode: 'always',
    onError: (err: any) => {
      if (!reportSaveError(err, 'Failed to add expense')) return;
      setModalOpen(false);
      setAmount('');
      setDescription('');
    },
  });

  if (isLoading) return <LoadingState message="Loading expenses..." />;
  if (isError) return <ErrorState message="Failed to load expenses." onRetry={refetch} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: Spacing.md }}>
      <View style={styles.topRow}>
        <AppButton title="+ Add Expense" onPress={() => setModalOpen(true)} style={{ flex: 1 }} />
        <AppButton
          title="Budgets"
          variant="outline"
          onPress={() => navigation.navigate('Budgets')}
        />
        <AppButton
          title="Recurring"
          variant="outline"
          onPress={() => navigation.navigate('Recurring')}
        />
      </View>

      <AppInput
        label="Search Expenses"
        value={search}
        onChangeText={setSearch}
        placeholder="Search by description..."
      />

      <FlatList
        data={data?.items ?? []}
        keyExtractor={(item: any) => item.id}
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
          </AppCard>
        )}
      />

      <Modal visible={modalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>New Expense</Text>
            <AppInput
              label="Amount"
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
              placeholder="450"
            />
            <AppInput
              label="Description"
              value={description}
              onChangeText={setDescription}
              placeholder="Groceries, Lunch..."
            />
            <Text style={{ color: colors.textSecondary, fontWeight: '600', marginBottom: 6 }}>
              Category
            </Text>
            <View style={styles.catGrid}>
              {(categories ?? []).slice(0, 8).map((c: any) => (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => setSelectedCatId(c.id)}
                  style={[
                    styles.catChip,
                    {
                      borderColor: colors.border,
                      backgroundColor:
                        (selectedCatId || categories?.[0]?.id) === c.id
                          ? colors.primary
                          : colors.surfaceElevated,
                    },
                  ]}>
                  <Text
                    style={{
                      color:
                        (selectedCatId || categories?.[0]?.id) === c.id
                          ? '#FFF'
                          : colors.textPrimary,
                      fontSize: 12,
                    }}>
                    {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.topRow}>
              <AppButton title="Cancel" variant="outline" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
              <AppButton
                title="Save"
                loading={createMutation.isPending}
                onPress={() => createMutation.mutate()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', gap: 8, marginBottom: Spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { padding: Spacing.lg, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: Spacing.md },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md },
  catChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
});
