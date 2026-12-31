import React from 'react';
import { Alert, Text, TextInput } from 'react-native';
import renderer, { act, ReactTestInstance, ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '../src/api/client';
import { AppButton } from '../src/components/ui/AppButton';
import { RestoreFileDialog } from '../src/components/RestoreFileDialog';
import { ExpensesScreen } from '../src/screens/expenses/ExpensesScreen';
import { NetWorthScreen } from '../src/screens/networth/NetWorthScreen';
import { SalaryScreen } from '../src/screens/salary/SalaryScreen';
import { AccountCard } from '../src/screens/settings/AccountCard';
import { BackupCard } from '../src/screens/settings/BackupCard';
import { SharedLedgerScreen } from '../src/screens/shared/SharedLedgerScreen';
import { SplitExpensesScreen } from '../src/screens/splits/SplitExpensesScreen';
import { useAuthStore } from '../src/store/authStore';
import { useBackupStore } from '../src/store/backupStore';

jest.mock('../src/api/client', () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock('react-native-mmkv', () => ({
  MMKV: class {
    data = new Map<string, any>();
    set = (key: string, value: any) => this.data.set(key, value);
    getString = (key: string) => this.data.get(key);
    getBoolean = (key: string) => this.data.get(key);
    contains = (key: string) => this.data.has(key);
    delete = (key: string) => this.data.delete(key);
  },
}));
jest.mock('../src/services/secureStorage', () => ({
  loadAuthTokens: jest.fn(async () => null),
  saveAuthTokens: jest.fn(),
  clearAuthTokens: jest.fn(async () => undefined),
}));
jest.mock('../src/services/backupFiles', () => ({ pickBackupFile: jest.fn(), shareBackupFile: jest.fn() }));
jest.mock('../src/services/receiptScanner', () => ({ scanReceipt: jest.fn() }));
jest.mock('react-native-share', () => ({ __esModule: true, default: { open: jest.fn(async () => ({})) } }));
jest.mock('react-native-calendars', () => ({ Calendar: () => null }));

const api = apiClient as unknown as Record<'get' | 'post' | 'put' | 'delete', jest.Mock>;
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
let screen: ReactTestRenderer;
let client: QueryClient;

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });

async function show(element: React.ReactElement, routes: Record<string, any>) {
  api.get.mockImplementation(async (url: string, config?: any) => {
    const route = routes[url.split('?')[0]];
    if (route === undefined) throw new Error(`Unexpected request: ${url}`);
    return { data: typeof route === 'function' ? route(config?.params) : route };
  });
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await act(async () => {
    screen = renderer.create(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
  });
  await settle();
}

const flat = (node: any): string => (Array.isArray(node) ? node.map(flat).join('') : typeof node === 'object' ? '' : String(node ?? ''));
const texts = () => screen.root.findAllByType(Text).map((t) => flat(t.props.children)).join('\n');
const buttons = (title: string): ReactTestInstance[] => screen.root.findAll((n) => n.type === AppButton && n.props.title === title);
const press = async (title: string, index = 0) => {
  await act(async () => buttons(title)[index].props.onPress());
  await settle();
};
const type = (label: string, value: string) =>
  act(async () => {
    const field = screen.root.findAll((n) => n.props.label === label && !!n.findAllByType(TextInput).length)[0];
    field.findByType(TextInput).props.onChangeText(value);
  });

// The first render loads React Native itself, which is slow on a cold cache
jest.setTimeout(60000);
beforeEach(() => jest.clearAllMocks());
afterEach(async () => {
  await act(async () => screen.unmount());
  client.clear();
});

const category = { id: 'c1', name: 'Groceries' };

it('Expenses: loads the next page, keeping what is shown', async () => {
  const expense = (id: string) => ({ id, description: `Expense ${id}`, amount: '10', categoryId: 'c1', category, transactionDate: '2026-12-30T12:00:00.000Z' });
  await show(<ExpensesScreen navigation={{ navigate: jest.fn() }} />, {
    '/expenses/categories': [category],
    '/expenses': (params: any) =>
      params.page === 1 ? { items: [expense('1'), expense('2')], nextPage: 2 } : { items: [expense('2'), expense('3')], nextPage: null },
  });
  expect(texts()).not.toContain('Expense 3');
  await press('Load More');
  expect(texts().match(/Expense \d/g)).toEqual(['Expense 1', 'Expense 2', 'Expense 3']);
  expect(buttons('Load More')).toHaveLength(0);
});

it('Salary: lists and adds other income', async () => {
  await show(<SalaryScreen />, {
    '/salary': { salaries: [], additionalIncome: [{ id: 'i1', title: 'Diwali', incomeType: 'BONUS', amount: '5000', receivedDate: '2026-11-01T12:00:00.000Z' }] },
  });
  expect(texts()).toContain('Diwali');
  api.post.mockResolvedValue({ data: {} });
  await press('+ Add Other Income');
  await type('Title', 'Rent from flat');
  await type('Amount', '900');
  await press('Save');
  expect(api.post).toHaveBeenCalledWith('/salary/income', expect.objectContaining({ title: 'Rent from flat', amount: 900, incomeType: 'BONUS' }));
});

it('Net worth: shows the parts and sets the actual cash', async () => {
  await show(<NetWorthScreen />, {
    '/net-worth/summary': { netWorth: 500, totalAssets: 1500, cashBalance: -200, savingsTotal: 700, investmentsTotal: 1000, lentReceivable: 0, borrowedPayable: 1000 },
    '/net-worth/payoff-plan': { snowball: { months: 1, totalInterestPaid: 0 }, avalanche: { months: 1, totalInterestPaid: 0 } },
  });
  expect(texts()).toContain('-₹200.00');
  expect(texts()).toContain('below zero');
  api.put.mockResolvedValue({ data: {} });
  await press('Set Actual Cash');
  await type('Amount', '0');
  await press('Save');
  expect(api.put).toHaveBeenCalledWith('/net-worth/cash', { actualCash: 0 });
});

it('Splits: settles a share, and edits only the bill once someone has paid', async () => {
  const person = (id: string, outstanding: number) => ({ id, personName: id, shareAmount: '300', outstanding, settled: outstanding === 0 });
  await show(<SplitExpensesScreen />, {
    '/splits': [{ id: 's1', title: 'Dinner', totalAmount: '900', paidByUser: true, splitDate: '2026-12-30T12:00:00.000Z', participants: [person('Alex', 0), person('Priya', 300)] }],
  });
  expect(texts()).toContain('Alex: ₹300.00 • Settled');
  expect(texts()).toContain('Priya owes you ₹300.00');
  await press('Mark Paid');
  api.post.mockResolvedValue({ data: {} });
  const confirm = alert.mock.calls[0][2]!.find((b) => b.text === 'Mark as Paid')!;
  await act(async () => confirm.onPress!());
  await settle();
  expect(api.post).toHaveBeenCalledWith('/splits/s1/participants/Priya/settle');

  await press('Edit');
  expect(texts()).not.toContain('Split With');
  api.put.mockResolvedValue({ data: {} });
  await type('Title', 'Late dinner');
  await press('Save');
  expect(api.put).toHaveBeenCalledWith('/splits/s1', expect.objectContaining({
    title: 'Late dinner',
    paidByUser: true,
    participants: [{ personName: 'Alex', shareAmount: 300 }, { personName: 'Priya', shareAmount: 300 }],
  }));
});

it('Sharing: shows the invite code once, and members can view and leave', async () => {
  const ledger = { id: 'l1', role: 'MEMBER', title: 'Home', ownerName: 'Sam', status: 'ACCEPTED', categoryName: null };
  await show(<SharedLedgerScreen />, {
    '/shared-ledger': [ledger],
    '/expenses/categories': [category],
    '/shared-ledger/l1/expenses': (params: any) => ({
      year: params.year ?? 2027, month: params.month ?? 1, totalSpent: 50, monthlyLimit: null,
      items: [{ id: 'e1', amount: '50', description: 'Milk', categoryName: 'Groceries', transactionDate: '2027-01-01T12:00:00.000Z' }],
    }),
  });
  expect(texts()).toContain('Shared by Sam');
  expect(buttons('Leave').length).toBeGreaterThan(0);
  await press('View Spending');
  expect(texts()).toContain('Milk');
  expect(texts()).toContain('Jan 2027');
  await press('‹');
  expect(texts()).toContain('Dec 2026');

  api.post.mockResolvedValue({ data: { inviteCode: 'K7QM2XRP4T', sharedWithEmail: 'p@example.com', title: 'Food' } });
  await press('+ Share My Spending');
  await type('Title', 'Food');
  await type('Their FinTrack Email', 'p@example.com');
  await press('Create Invite');
  expect(api.post).not.toHaveBeenCalled(); // what to share must be chosen first
  const all = screen.root.findAll((n) => n.props.accessibilityState && !!n.props.onPress && n.findAllByType(Text).some((t) => t.props.children === 'All My Spending'))[0];
  await act(async () => all.props.onPress());
  await press('Create Invite');
  expect(api.post).toHaveBeenCalledWith('/shared-ledger', expect.objectContaining({ sharedWithEmail: 'p@example.com', categoryId: undefined }));
  expect(texts()).toContain('K7QM2XRP4T');
});

it('Backups: restores a saved backup after confirmation', async () => {
  await show(<BackupCard />, {
    '/backups/config': { frequency: 'WEEKLY', cloudEnabled: true },
    '/backups/history': [{ id: 'b1', fileName: 'x.json', fileSizeBytes: 2048, createdAt: '2026-12-30T12:00:00.000Z' }],
  });
  api.post.mockResolvedValue({ data: { total: 3 } });
  await press('Restore');
  expect(api.post).not.toHaveBeenCalled();
  await press('Restore', buttons('Restore').length - 1);
  expect(api.post).toHaveBeenCalledWith('/backups/b1/restore', { confirmRestore: true }, expect.anything());
  expect(alert).toHaveBeenCalledWith('Restore Complete', '3 deleted records were brought back.');
});

it('Backups: a chosen file waits for confirmation above any screen', async () => {
  await show(<RestoreFileDialog />, {});
  await act(async () => useBackupStore.getState().setPicked({ name: 'mine.json', envelope: { a: 1 } }));
  expect(texts()).toContain('mine.json');
  api.post.mockResolvedValue({ data: { total: 0 } });
  await press('Restore');
  expect(api.post).toHaveBeenCalledWith('/backups/restore', { envelope: { a: 1 }, confirmRestore: true }, expect.anything());
  expect(useBackupStore.getState().picked).toBeNull();
});

it('Account: deletes only with the password, then signs out', async () => {
  const logoutLocal = jest.fn(async () => undefined);
  useAuthStore.setState({ logoutLocal });
  await show(<AccountCard />, { '/users/me': { id: 'u1', email: 'a@example.com', emailVerifiedAt: null, canVerifyEmail: false } });
  expect(buttons('Confirm Email')).toHaveLength(0);
  await press('Delete Account');
  await press('Delete Forever');
  expect(api.delete).not.toHaveBeenCalled();
  await type('Your Password', 'secret');
  api.delete.mockRejectedValueOnce({ response: { data: { message: 'Password is incorrect' } } });
  await press('Delete Forever');
  expect(alert).toHaveBeenCalledWith('Error', 'Password is incorrect');
  expect(logoutLocal).not.toHaveBeenCalled();
  api.delete.mockResolvedValue({ data: { success: true } });
  await press('Delete Forever');
  expect(api.delete).toHaveBeenCalledWith('/users/me', { data: { password: 'secret' } });
  expect(logoutLocal).toHaveBeenCalled();
});
