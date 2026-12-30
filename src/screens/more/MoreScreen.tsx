import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppCard } from '../../components/ui/AppCard';
import { Spacing } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeContext';

const MORE_ITEMS = [
  { route: 'Salary', title: 'Salary Management', subtitle: 'Monthly salary, deductions, confirmation & bonuses' },
  { route: 'SavingsGoals', title: 'Savings Goals', subtitle: 'Emergency fund & target trackers' },
  { route: 'Investments', title: 'Investments & SIPs', subtitle: 'Mutual funds, SIP, RD, FD portfolio' },
  { route: 'NetWorth', title: 'Net Worth & Payoff', subtitle: 'Assets vs debt & Snowball/Avalanche planner' },
  { route: 'SharedLedger', title: 'Family Shared Ledger', subtitle: 'Co-manage household categories & budgets' },
  { route: 'SplitExpenses', title: 'Split Expenses', subtitle: 'Shared bills linked to Lent & Borrowed' },
  { route: 'Drafts', title: 'UPI / SMS Auto-Drafts', subtitle: 'Review & approve parsed transactions' },
  { route: 'Budgets', title: 'Monthly Budgets', subtitle: 'Overall & category limits + alerts' },
  { route: 'Recurring', title: 'Recurring & Subscriptions', subtitle: 'Rent, utilities, Netflix, renewals' },
  { route: 'Reports', title: 'Reports & Analytics', subtitle: '12 report types in PDF & Excel' },
  { route: 'Calendar', title: 'Financial Calendar', subtitle: 'Month/week/day event schedule' },
  { route: 'Notes', title: 'Notes', subtitle: 'Pinned notes & attached reminders' },
  { route: 'Reminders', title: 'Reminders & Alarms', subtitle: '7/3/2/1/0-day & custom schedules' },
  { route: 'AlarmSettings', title: 'Alarm & Sound Settings', subtitle: 'Custom sounds, vibration & OS limits' },
  { route: 'History', title: 'Financial Audit History', subtitle: 'Immutable change log & reasons' },
  { route: 'Settings', title: 'Settings & Backups', subtitle: 'Security, biometrics, currency, backups' },
];

export const MoreScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.container}>
      {MORE_ITEMS.map((item) => (
        <TouchableOpacity key={item.route} onPress={() => navigation.navigate(item.route)}>
          <AppCard>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700' }}>
                  {item.title}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                  {item.subtitle}
                </Text>
              </View>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>›</Text>
            </View>
          </AppCard>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { padding: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
