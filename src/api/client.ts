import axios, { AxiosError, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';
import { tokenUserId } from '../utils/token';
import { generateUuid } from '../utils/uuid';
import { loadAuthTokens, saveAuthTokens } from '../services/secureStorage';
import { useAuthStore } from '../store/authStore';
import {
  canQueueOffline,
  claimUntaggedMutations,
  enqueueMutation,
  getOfflineQueue,
  incrementRetryCount,
  purgeQueuedAuthRequests,
  removeQueuedMutation,
} from './offlineQueue';

export const BASE_URL =
  ((globalThis as { process?: { env?: Record<string, string> } }).process?.env?.API_BASE_URL) ||
  'https://1d2c-2405-201-e031-40be-d898-ca26-8b9c-28a0.ngrok-free.app/api/v1';

export const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

let isRefreshing = false;
let pendingRequests: Array<(token: string | null) => void> = [];

type RequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
  /** Set to the owning user when replaying the offline queue, so a failure isn't queued again. */
  _queueOwner?: string;
};

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const tokens = await loadAuthTokens();
  const queueOwner = (config as RequestConfig)._queueOwner;
  if (queueOwner && tokenUserId(tokens?.accessToken) !== queueOwner) {
    throw new Error('Signed-in account changed before this offline entry was sent');
  }
  if (tokens?.accessToken) {
    config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  if (['post', 'put', 'patch', 'delete'].includes((config.method ?? '').toLowerCase())) {
    if (!config.headers['X-Idempotency-Key']) {
      config.headers['X-Idempotency-Key'] = generateUuid();
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RequestConfig;
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingRequests.push((newToken) => {
            if (!newToken) {
              reject(error);
              return;
            }
            original.headers.Authorization = `Bearer ${newToken}`;
            resolve(apiClient(original));
          });
        });
      }

      isRefreshing = true;
      try {
        const tokens = await loadAuthTokens();
        if (!tokens?.refreshToken) {
          throw new Error('Missing refresh token');
        }
        const res = await axios.post(`${BASE_URL}/auth/refresh`, {
          refreshToken: tokens.refreshToken,
        });
        const { accessToken, refreshToken } = res.data as {
          accessToken: string;
          refreshToken: string;
        };
        await saveAuthTokens({ accessToken, refreshToken });
        pendingRequests.forEach((cb) => cb(accessToken));
        pendingRequests = [];
        original.headers.Authorization = `Bearer ${accessToken}`;
        if (original.url === '/auth/logout') {
          // The refresh above replaced the session's token, so revoke the new one
          original.data = JSON.stringify({ ...JSON.parse(original.data ?? '{}'), refreshToken });
        }
        return apiClient(original);
      } catch (refreshError) {
        pendingRequests.forEach((cb) => cb(null));
        pendingRequests = [];
        await useAuthStore.getState().logoutLocal();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // Queue mutating requests when offline/network fails so financial records are never lost
    if (
      !error.response &&
      original &&
      !original._queueOwner &&
      canQueueOffline(original.method ?? '', original.url ?? '')
    ) {
      enqueueMutation(
        original.method?.toUpperCase() as 'POST' | 'PUT',
        original.url ?? '',
        original.data,
        String(original.headers['X-Idempotency-Key'] ?? generateUuid()),
        tokenUserId(String(original.headers.Authorization ?? '')),
      );
      (error as AxiosError & { queuedOffline?: boolean }).queuedOffline = true;
    }

    return Promise.reject(error);
  },
);

export async function claimUntaggedOfflineEntries(): Promise<void> {
  const userId = tokenUserId((await loadAuthTokens())?.accessToken);
  if (userId) claimUntaggedMutations(userId);
}

let activeFlush: Promise<{ synced: number; failed: number }> | null = null;

/** Replays queued requests. Overlapping calls share one run so nothing is sent twice. */
export function flushOfflineQueue(): Promise<{ synced: number; failed: number }> {
  activeFlush ??= replayQueue().finally(() => {
    activeFlush = null;
  });
  return activeFlush;
}

async function replayQueue(): Promise<{ synced: number; failed: number }> {
  purgeQueuedAuthRequests();
  const userId = tokenUserId((await loadAuthTokens())?.accessToken);
  // Entries made by another account stay stored until that account signs in again
  const queue = userId ? getOfflineQueue().filter((q) => q.userId === userId) : [];
  let synced = 0;
  let failed = 0;
  for (const item of queue) {
    try {
      await apiClient.request({
        method: item.method,
        url: item.url,
        data: item.data,
        headers: { 'X-Idempotency-Key': item.idempotencyKey },
        _queueOwner: userId,
      } as AxiosRequestConfig);
      removeQueuedMutation(item.id);
      synced += 1;
    } catch {
      incrementRetryCount(item.id);
      failed += 1;
    }
  }
  return { synced, failed };
}
