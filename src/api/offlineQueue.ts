import { MMKV } from 'react-native-mmkv';
import { v4 as uuidv4 } from 'uuid';

export interface QueuedMutation {
  id: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  data?: unknown;
  idempotencyKey: string;
  createdAt: string;
  retryCount: number;
}

const QUEUE_KEY = 'fintrack_offline_mutations';
const storage = new MMKV({ id: 'fintrack-offline-queue' });

export function getOfflineQueue(): QueuedMutation[] {
  const raw = storage.getString(QUEUE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as QueuedMutation[];
  } catch {
    return [];
  }
}

export function enqueueMutation(
  method: QueuedMutation['method'],
  url: string,
  data?: unknown,
  idempotencyKey = uuidv4(),
): QueuedMutation {
  const queue = getOfflineQueue();
  const item: QueuedMutation = {
    id: uuidv4(),
    method,
    url,
    data,
    idempotencyKey,
    createdAt: new Date().toISOString(),
    retryCount: 0,
  };
  queue.push(item);
  storage.set(QUEUE_KEY, JSON.stringify(queue));
  return item;
}

export function removeQueuedMutation(id: string): void {
  const queue = getOfflineQueue().filter((q) => q.id !== id);
  storage.set(QUEUE_KEY, JSON.stringify(queue));
}

export function incrementRetryCount(id: string): void {
  const queue = getOfflineQueue().map((q) =>
    q.id === id ? { ...q, retryCount: q.retryCount + 1 } : q,
  );
  storage.set(QUEUE_KEY, JSON.stringify(queue));
}
