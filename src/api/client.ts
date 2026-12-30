import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { loadAuthTokens, saveAuthTokens } from '../services/secureStorage';
import { useAuthStore } from '../store/authStore';
import { enqueueMutation, getOfflineQueue, incrementRetryCount, removeQueuedMutation } from './offlineQueue';

const BASE_URL =
  ((globalThis as { process?: { env?: Record<string, string> } }).process?.env?.API_BASE_URL) ||
  'https://57c7-2405-201-e031-40be-7553-d90-1f4-2201.ngrok-free.app/api/v1';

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

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const tokens = await loadAuthTokens();
  if (tokens?.accessToken) {
    config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  if (['post', 'put', 'patch', 'delete'].includes((config.method ?? '').toLowerCase())) {
    if (!config.headers['X-Idempotency-Key']) {
      config.headers['X-Idempotency-Key'] = uuidv4();
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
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
    if (!error.response && original && ['post', 'put', 'patch'].includes((original.method ?? '').toLowerCase())) {
      enqueueMutation(
        (original.method?.toUpperCase() as 'POST' | 'PUT' | 'PATCH') ?? 'POST',
        original.url ?? '',
        original.data,
        String(original.headers['X-Idempotency-Key'] ?? uuidv4()),
      );
    }

    return Promise.reject(error);
  },
);

export async function flushOfflineQueue(): Promise<{ synced: number; failed: number }> {
  const queue = getOfflineQueue();
  let synced = 0;
  let failed = 0;
  for (const item of queue) {
    try {
      await apiClient.request({
        method: item.method,
        url: item.url,
        data: item.data,
        headers: { 'X-Idempotency-Key': item.idempotencyKey },
      });
      removeQueuedMutation(item.id);
      synced += 1;
    } catch {
      incrementRetryCount(item.id);
      failed += 1;
    }
  }
  return { synced, failed };
}
