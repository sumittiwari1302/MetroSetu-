import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export type OfflineActionType = 'assistant_query' | 'complaint_draft';

export interface QueuedAction<T = unknown> {
  id: string;
  type: OfflineActionType;
  label: string;
  payload: T;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

interface OfflineQueueDB extends DBSchema {
  actions: {
    key: string;
    value: QueuedAction;
    indexes: { 'by-createdAt': string };
  };
}

const DB_NAME = 'metrosetu-offline-queue';
const DB_VERSION = 1;
const STORE_NAME = 'actions';

type QueueListener = () => void;
const listeners = new Set<QueueListener>();
const memoryFallback = new Map<string, QueuedAction>();

let dbPromise: Promise<IDBPDatabase<OfflineQueueDB>> | null = null;
let isProcessing = false;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function getDb(): Promise<IDBPDatabase<OfflineQueueDB>> {
  if (!dbPromise) {
    dbPromise = openDB<OfflineQueueDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('by-createdAt', 'createdAt');
        }
      },
    });
  }
  return dbPromise;
}

function notifyListeners(): void {
  listeners.forEach((listener) => listener());
}

function generateActionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `q-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Subscribe to queue mutations (enqueue, remove, clear, processQueue).
 */
export function subscribeOfflineQueue(listener: QueueListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Enqueue an offline or network-failed action into IndexedDB.
 */
export async function enqueue<T>(
  type: OfflineActionType,
  payload: T,
  label: string
): Promise<QueuedAction<T>> {
  const item: QueuedAction<T> = {
    id: generateActionId(),
    type,
    label,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };

  if (hasIndexedDb()) {
    const db = await getDb();
    await db.put(STORE_NAME, item);
  } else {
    memoryFallback.set(item.id, item);
  }

  notifyListeners();
  return item;
}

/**
 * List all queued actions ordered oldest-first.
 */
export async function list(): Promise<QueuedAction[]> {
  if (hasIndexedDb()) {
    const db = await getDb();
    return db.getAllFromIndex(STORE_NAME, 'by-createdAt');
  }
  return Array.from(memoryFallback.values()).sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  );
}

/**
 * Remove a single queued action by id.
 */
export async function remove(id: string): Promise<void> {
  if (hasIndexedDb()) {
    const db = await getDb();
    await db.delete(STORE_NAME, id);
  } else {
    memoryFallback.delete(id);
  }
  notifyListeners();
}

/**
 * Clear all queued actions.
 */
export async function clear(): Promise<void> {
  if (hasIndexedDb()) {
    const db = await getDb();
    await db.clear(STORE_NAME);
  } else {
    memoryFallback.clear();
  }
  notifyListeners();
}

/**
 * Process queued actions sequentially with an in-flight guard to prevent duplicate runs.
 * Successfully processed items are removed; failed items remain with updated attempt counts.
 */
export async function processQueue(
  handler: (item: QueuedAction) => Promise<void>
): Promise<{ processed: number; failed: number }> {
  if (isProcessing) {
    return { processed: 0, failed: 0 };
  }

  isProcessing = true;
  let processed = 0;
  let failed = 0;

  try {
    const items = await list();
    for (const item of items) {
      try {
        await handler(item);
        if (hasIndexedDb()) {
          const db = await getDb();
          await db.delete(STORE_NAME, item.id);
        } else {
          memoryFallback.delete(item.id);
        }
        processed += 1;
      } catch (error) {
        const updated: QueuedAction = {
          ...item,
          attempts: item.attempts + 1,
          lastError:
            error instanceof Error ? error.message : 'Retry failed',
        };
        if (hasIndexedDb()) {
          const db = await getDb();
          await db.put(STORE_NAME, updated);
        } else {
          memoryFallback.set(updated.id, updated);
        }
        failed += 1;
      }
    }
  } finally {
    isProcessing = false;
    notifyListeners();
  }

  return { processed, failed };
}

/**
 * Returns true when an error indicates offline or network transport failure
 * (rather than a structured HTTP 4xx/5xx API response).
 */
export function isNetworkFailure(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true;
  }
  return error instanceof TypeError;
}

/**
 * Resets cached DB handle (intended for unit tests).
 */
export function resetOfflineQueueForTests(): void {
  dbPromise = null;
  isProcessing = false;
  memoryFallback.clear();
  listeners.clear();
}
