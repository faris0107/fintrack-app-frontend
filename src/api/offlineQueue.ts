import { MMKV } from 'react-native-mmkv';
import { generateUuid } from '../utils/uuid';

export interface QueuedMutation {
  id: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  data?: unknown;
  idempotencyKey: string;
  /** Account that made the change; missing on items stored by earlier app versions. */
  userId?: string;
  createdAt: string;
  retryCount: number;
}

const QUEUE_KEY = 'fintrack_offline_mutations';
const storage = new MMKV({ id: 'fintrack-offline-queue' });

// Only requests the backend can safely receive twice: it either deduplicates them by
// X-Idempotency-Key or treats them as an update. Anything else could create duplicates
// when the first attempt was saved but its response was lost.
const RETRYABLE_POSTS = [
  /^\/(expenses|salary|borrowed|lent|budgets)$/,
  /^\/borrowed\/[^/]+\/repayments$/,
  /^\/lent\/[^/]+\/collections$/,
];

// Auth requests contain passwords and tokens, which must never be written to this storage
function isAuthUrl(url: string): boolean {
  return url.startsWith('/auth/');
}

export function canQueueOffline(method: string, url: string): boolean {
  // The cash someone has now would be wrong by the time a queued request is sent
  if (isAuthUrl(url) || url === '/net-worth/cash') return false;
  const m = method.toUpperCase();
  return m === 'PUT' || (m === 'POST' && RETRYABLE_POSTS.some((re) => re.test(url)));
}

/** Removes login/registration requests that earlier app versions stored with their passwords. */
export function purgeQueuedAuthRequests(): void {
  const queue = getOfflineQueue();
  const kept = queue.filter((q) => !isAuthUrl(q.url));
  if (kept.length !== queue.length) {
    storage.set(QUEUE_KEY, JSON.stringify(kept));
  }
}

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
  idempotencyKey = generateUuid(),
  userId?: string,
): QueuedMutation {
  const queue = getOfflineQueue();
  const item: QueuedMutation = {
    id: generateUuid(),
    method,
    url,
    data,
    idempotencyKey,
    userId,
    createdAt: new Date().toISOString(),
    retryCount: 0,
  };
  queue.push(item);
  storage.set(QUEUE_KEY, JSON.stringify(queue));
  return item;
}

/** Assigns items stored by earlier app versions to the account already signed in at app start. */
export function claimUntaggedMutations(userId: string): void {
  const queue = getOfflineQueue();
  if (queue.some((q) => !q.userId)) {
    storage.set(QUEUE_KEY, JSON.stringify(queue.map((q) => (q.userId ? q : { ...q, userId }))));
  }
}

/** Forgets everything still waiting to be sent for an account, for example after it is deleted. */
export function purgeQueueOf(userId: string): void {
  storage.set(QUEUE_KEY, JSON.stringify(getOfflineQueue().filter((q) => q.userId !== userId)));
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
