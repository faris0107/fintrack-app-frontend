import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { BiometricLockScreen } from '../screens/auth/BiometricLockScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { ResetPasswordScreen } from '../screens/auth/ResetPasswordScreen';
import { BorrowedScreen } from '../screens/borrowed/BorrowedScreen';
import { CalendarScreen } from '../screens/calendar/CalendarScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { DraftsScreen } from '../screens/drafts/DraftsScreen';
import { BudgetsScreen } from '../screens/expenses/BudgetsScreen';
import { ExpensesScreen } from '../screens/expenses/ExpensesScreen';
import { RecurringScreen } from '../screens/expenses/RecurringScreen';
import { HistoryScreen } from '../screens/history/HistoryScreen';
import { InvestmentsScreen } from '../screens/investments/InvestmentsScreen';
import { LentScreen } from '../screens/lent/LentScreen';
import { MoreScreen } from '../screens/more/MoreScreen';
import { NetWorthScreen } from '../screens/networth/NetWorthScreen';
import { NotesScreen } from '../screens/notes/NotesScreen';
import { AlarmSettingsScreen } from '../screens/reminders/AlarmSettingsScreen';
import { RemindersScreen } from '../screens/reminders/RemindersScreen';
import { ReportsScreen } from '../screens/reports/ReportsScreen';
import { SalaryScreen } from '../screens/salary/SalaryScreen';
import { SavingsGoalsScreen } from '../screens/savings/SavingsGoalsScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { SharedLedgerScreen } from '../screens/shared/SharedLedgerScreen';
import { SplitExpensesScreen } from '../screens/splits/SplitExpensesScreen';
import { RestoreFileDialog } from '../components/RestoreFileDialog';
import { useAuthStore } from '../store/authStore';
import { useReceiptStore } from '../store/receiptStore';
import { useTheme } from '../theme/ThemeContext';

const AuthStack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const MainStack = createNativeStackNavigator();

const TAB_ICONS: Record<string, { active: string; inactive: string }> = {
  Home: { active: 'home', inactive: 'home-outline' },
  Expenses: { active: 'wallet', inactive: 'wallet-outline' },
  Borrowed: { active: 'arrow-down-circle', inactive: 'arrow-down-circle-outline' },
  Lent: { active: 'arrow-up-circle', inactive: 'arrow-up-circle-outline' },
  More: { active: 'grid', inactive: 'grid-outline' },
};

const MainTabs: React.FC = () => {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      // Return to the receipt that was being scanned when the app locked
      initialRouteName={useReceiptStore.getState().status === 'idle' ? 'Home' : 'Expenses'}
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          const icon = TAB_ICONS[route.name] ?? { active: 'ellipse', inactive: 'ellipse-outline' };
          return <Ionicons name={focused ? icon.active : icon.inactive} size={size} color={color} />;
        },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.textPrimary,
      })}>
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Expenses" component={ExpensesScreen} />
      <Tab.Screen name="Borrowed" component={BorrowedScreen} />
      <Tab.Screen name="Lent" component={LentScreen} />
      <Tab.Screen name="More" component={MoreScreen} />
    </Tab.Navigator>
  );
};

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, isLocked } = useAuthStore();
  const { colors, isDark } = useTheme();

  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.textPrimary,
      border: colors.border,
      notification: colors.primary,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      {!isAuthenticated ? (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
          <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
        </AuthStack.Navigator>
      ) : isLocked ? (
        <BiometricLockScreen />
      ) : (
        <>
          <MainStack.Navigator
            screenOptions={{
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.textPrimary,
            }}>
            <MainStack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
            <MainStack.Screen name="Salary" component={SalaryScreen} options={{ title: 'Salary Management' }} />
            <MainStack.Screen name="SavingsGoals" component={SavingsGoalsScreen} options={{ title: 'Savings Goals' }} />
            <MainStack.Screen name="Investments" component={InvestmentsScreen} options={{ title: 'Investments & SIPs' }} />
            <MainStack.Screen name="SharedLedger" component={SharedLedgerScreen} options={{ title: 'Family Shared Ledger' }} />
            <MainStack.Screen name="NetWorth" component={NetWorthScreen} options={{ title: 'Net Worth & Debt Payoff' }} />
            <MainStack.Screen name="SplitExpenses" component={SplitExpensesScreen} options={{ title: 'Split Expenses' }} />
            <MainStack.Screen name="Drafts" component={DraftsScreen} options={{ title: 'Transaction Auto-Drafts' }} />
            <MainStack.Screen name="Budgets" component={BudgetsScreen} options={{ title: 'Monthly Budgets' }} />
            <MainStack.Screen name="Recurring" component={RecurringScreen} options={{ title: 'Recurring & Subscriptions' }} />
            <MainStack.Screen name="Reports" component={ReportsScreen} options={{ title: 'Financial Reports' }} />
            <MainStack.Screen name="Calendar" component={CalendarScreen} options={{ title: 'Financial Calendar' }} />
            <MainStack.Screen name="Notes" component={NotesScreen} options={{ title: 'Notes' }} />
            <MainStack.Screen name="Reminders" component={RemindersScreen} options={{ title: 'Reminders' }} />
            <MainStack.Screen name="AlarmSettings" component={AlarmSettingsScreen} options={{ title: 'Alarm & Sound Settings' }} />
            <MainStack.Screen name="History" component={HistoryScreen} options={{ title: 'Audit History' }} />
            <MainStack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
          </MainStack.Navigator>
          <RestoreFileDialog />
        </>
      )}
    </NavigationContainer>
  );
};
