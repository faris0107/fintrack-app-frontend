import { canQueueOffline, enqueueMutation, getOfflineQueue, purgeQueueOf } from '../src/api/offlineQueue';
import { shiftMonth, validateFields, validateNewPassword } from '../src/utils/forms';

jest.mock('react-native-mmkv', () => ({
  MMKV: class {
    data = new Map<string, string>();
    set = (key: string, value: string) => this.data.set(key, value);
    getString = (key: string) => this.data.get(key);
  },
}));

describe('form rules', () => {
  it('checks new passwords like the server does', () => {
    expect(validateNewPassword('Str0ng!pass', 'Str0ng!pass')).toEqual({});
    expect(validateNewPassword('Str0ng!pass', 'other')).toHaveProperty('repeat');
    for (const weak of ['short1!', 'alllower1!', 'NoNumber!!', 'NoSymbol11']) {
      expect(validateNewPassword(weak, weak)).toHaveProperty('next');
    }
  });

  it('moves months across years', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 });
    expect(shiftMonth(2026, 6, 0)).toEqual({ year: 2026, month: 6 });
  });

  it('allows zero only where it makes sense, and checks email addresses', () => {
    const amount = { key: 'a', label: 'Amount', type: 'amount' } as const;
    expect(validateFields([amount], { a: '0' })).toHaveProperty('a');
    expect(validateFields([{ ...amount, allowZero: true }], { a: '0' })).toEqual({});
    expect(validateFields([{ ...amount, allowZero: true }], { a: '-5' })).toHaveProperty('a');
    const email = { key: 'e', label: 'Email', type: 'text', input: 'email' } as const;
    expect(validateFields([email], { e: 'someone' })).toHaveProperty('e');
    expect(validateFields([email], { e: 'someone@example.com' })).toEqual({});
  });
});

describe('offline queue', () => {
  it('never stores passwords, invite codes or a cash balance', () => {
    expect(canQueueOffline('POST', '/auth/change-password')).toBe(false);
    expect(canQueueOffline('DELETE', '/users/me')).toBe(false);
    expect(canQueueOffline('POST', '/shared-ledger/accept')).toBe(false);
    expect(canQueueOffline('PUT', '/net-worth/cash')).toBe(false);
    expect(canQueueOffline('PUT', '/salary/income/1')).toBe(true);
  });

  it('forgets a deleted account but keeps others', () => {
    enqueueMutation('POST', '/expenses', {}, 'k1', 'gone');
    enqueueMutation('POST', '/expenses', {}, 'k2', 'stays');
    purgeQueueOf('gone');
    expect(getOfflineQueue().map((q) => q.userId)).toEqual(['stays']);
  });
});
