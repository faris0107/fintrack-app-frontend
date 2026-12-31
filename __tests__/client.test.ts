import axios, { AxiosError } from 'axios';

const mockStore = new Map<string, string>();
jest.mock('react-native-mmkv', () => ({
  MMKV: class {
    getString(k: string) { return mockStore.get(k); }
    set(k: string, v: string) { mockStore.set(k, v); }
  },
}));
let mockTokens: { accessToken: string; refreshToken: string } | null;
jest.mock('../src/services/secureStorage', () => ({
  loadAuthTokens: async () => mockTokens,
  saveAuthTokens: async (t: any) => { mockTokens = t; },
  clearAuthTokens: async () => { mockTokens = null; },
}));

import { apiClient, claimUntaggedOfflineEntries, flushOfflineQueue } from '../src/api/client';
import { enqueueMutation, getOfflineQueue } from '../src/api/offlineQueue';

const tokensFor = (sub: string) => ({
  accessToken: `h.${Buffer.from(JSON.stringify({ sub, name: 'José' })).toString('base64url')}.s`,
  refreshToken: 'r1',
});
const offline = jest.fn(async (config: any) => { throw new AxiosError('Network Error', 'ERR_NETWORK', config); });
const ok = jest.fn(async (config: any) => ({ data: {}, status: 200, statusText: 'OK', headers: {}, config }));

beforeEach(() => {
  mockStore.clear();
  jest.clearAllMocks();
  mockTokens = tokensFor('alice');
  apiClient.defaults.adapter = offline as any;
});

it('never stores login or registration requests', async () => {
  await expect(apiClient.post('/auth/login', { password: 'secret' })).rejects.toBeDefined();
  await expect(apiClient.post('/auth/register', { password: 'secret' })).rejects.toBeDefined();
  expect([...mockStore.values()].join()).not.toContain('secret');
});

it('queues only requests that are safe to repeat', async () => {
  await expect(apiClient.post('/expenses', { amount: 1 })).rejects.toMatchObject({ queuedOffline: true });
  await expect(apiClient.post('/savings', { title: 'x' })).rejects.not.toHaveProperty('queuedOffline');
  expect(getOfflineQueue().map((q) => q.url)).toEqual(['/expenses']);
});

it('does not grow the queue when a retry fails', async () => {
  await apiClient.post('/expenses', { amount: 1 }).catch(() => {});
  await flushOfflineQueue();
  await flushOfflineQueue();
  expect(getOfflineQueue()).toHaveLength(1);
  expect(getOfflineQueue()[0].retryCount).toBe(2);
});

it('sends each item once with its original key and body when flushes overlap', async () => {
  await apiClient.post('/expenses', { amount: 1 }).catch(() => {});
  const key = getOfflineQueue()[0].idempotencyKey;
  apiClient.defaults.adapter = ok as any;
  await Promise.all([flushOfflineQueue(), flushOfflineQueue()]);
  expect(ok).toHaveBeenCalledTimes(1);
  expect(ok.mock.calls[0][0].headers['X-Idempotency-Key']).toBe(key);
  expect(JSON.parse(ok.mock.calls[0][0].data)).toEqual({ amount: 1 });
  expect(getOfflineQueue()).toHaveLength(0);
});

it('keeps offline entries for the account that made them', async () => {
  await apiClient.post('/expenses', { amount: 1 }).catch(() => {});
  apiClient.defaults.adapter = ok as any;
  mockTokens = tokensFor('bob');
  await flushOfflineQueue();
  expect(ok).not.toHaveBeenCalled();
  expect(getOfflineQueue()).toHaveLength(1);
  mockTokens = tokensFor('alice');
  await flushOfflineQueue();
  expect(ok).toHaveBeenCalledTimes(1);
  expect(getOfflineQueue()).toHaveLength(0);
});

it('stops syncing if the account changes part-way through', async () => {
  await apiClient.post('/expenses', { amount: 1 }).catch(() => {});
  await apiClient.post('/expenses', { amount: 2 }).catch(() => {});
  apiClient.defaults.adapter = (async (config: any) => {
    mockTokens = tokensFor('bob');
    return ok(config);
  }) as any;
  await flushOfflineQueue();
  expect(ok).toHaveBeenCalledTimes(1);
  expect(getOfflineQueue()).toHaveLength(1);
});

it('sends entries from earlier app versions only once an owner is known', async () => {
  enqueueMutation('POST', '/expenses', '{"amount":1}');
  apiClient.defaults.adapter = ok as any;
  await flushOfflineQueue();
  expect(ok).not.toHaveBeenCalled();
  await claimUntaggedOfflineEntries();
  await flushOfflineQueue();
  expect(ok).toHaveBeenCalledTimes(1);
});

describe('when the access token has expired', () => {
  const expired = async (config: any) => {
    const response: any = { status: 401, data: {}, headers: {}, config };
    throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, null, response);
  };
  let post: jest.SpyInstance;
  beforeEach(() => {
    apiClient.defaults.adapter = expired as any;
    post = jest.spyOn(axios, 'post');
  });
  afterEach(() => post.mockRestore());

  it.each([undefined, 404, 503])('stays signed in and keeps the entry if renewal fails with %s', async (status) => {
    post.mockRejectedValue(new AxiosError('x', 'E', undefined, null, status ? ({ status } as any) : undefined));
    const other = apiClient.post('/lent', { amount: 2 });
    await expect(apiClient.post('/expenses', { amount: 1 })).rejects.toMatchObject({ queuedOffline: true });
    await expect(other).rejects.toMatchObject({ queuedOffline: true });
    expect(mockTokens).not.toBeNull();
    expect(getOfflineQueue().map((q) => q.url).sort()).toEqual(['/expenses', '/lent']);
  });

  it('signs out when the server rejects the session', async () => {
    post.mockRejectedValue(new AxiosError('x', 'E', undefined, null, { status: 401 } as any));
    await expect(apiClient.post('/expenses', { amount: 1 })).rejects.toBeDefined();
    expect(mockTokens).toBeNull();
    expect(getOfflineQueue()).toHaveLength(0);
  });

  it('stays signed in when renewal works but the repeated request fails', async () => {
    post.mockResolvedValue({ data: tokensFor('alice') });
    let calls = 0;
    apiClient.defaults.adapter = (async (config: any) => {
      calls += 1;
      if (calls === 1) return expired(config);
      throw new AxiosError('bad', 'E', config, null, { status: 400, data: {}, headers: {}, config } as any);
    }) as any;
    await expect(apiClient.post('/expenses', {})).rejects.toMatchObject({ response: { status: 400 } });
    expect(mockTokens).not.toBeNull();
  });
});

it('removes auth requests stored by earlier versions and keeps financial ones', async () => {
  enqueueMutation('POST', '/auth/login', '{"password":"secret"}');
  enqueueMutation('POST', '/expenses', '{"amount":1}');
  await flushOfflineQueue();
  expect(getOfflineQueue().map((q) => q.url)).toEqual(['/expenses']);
});

it('logs out the refreshed session when the access token has expired', async () => {
  const post = jest.spyOn(axios, 'post').mockResolvedValue({ data: { accessToken: 'a2', refreshToken: 'r2' } });
  const bodies: string[] = [];
  apiClient.defaults.adapter = (async (config: any) => {
    bodies.push(config.data);
    if (bodies.length === 1) {
      const response: any = { status: 401, data: {}, headers: {}, config };
      throw new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', config, null, response);
    }
    return ok(config);
  }) as any;
  await apiClient.post('/auth/logout', { refreshToken: 'r1', fcmToken: 'phone' });
  expect(JSON.parse(bodies[1])).toEqual({ refreshToken: 'r2', fcmToken: 'phone' });
  post.mockRestore();
});
