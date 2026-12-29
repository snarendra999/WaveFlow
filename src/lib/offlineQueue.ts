import { openDB, type IDBPDatabase } from 'idb';
import type { EnteredBy } from '../context/AuthContext';
import { nowISTISO } from './format';

export type QueueTable =
  | 'looms'
  | 'weavers'
  | 'daily_counts'
  | 'warps'
  | 'owed_entries'
  | 'wage_weeks'
  | 'expenses'
  | 'to_buy'
  | 'loans'
  | 'loan_payments'
  | 'activity_log';

export type QueueOperation = 'upsert' | 'insert' | 'delete';

export interface OfflineQueueItem {
  id: string;
  table: QueueTable;
  operation: QueueOperation;
  record_id: string;
  payload: Record<string, unknown>;
  entered_by: EnteredBy;
  created_at: string; // IST ISO
  attempts: number;
}

const DB_NAME = 'weave_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'sync_queue';
const FALLBACK_KEY = 'weave_offline_queue_fallback';

let dbPromise: Promise<IDBPDatabase> | null = null;

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

async function getDB(): Promise<IDBPDatabase | null> {
  if (!hasIndexedDB()) return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

function readFallback(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

function writeFallback(items: OfflineQueueItem[]): void {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

function makeQueueId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `q-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function enqueueOfflineOp(input: {
  table: QueueTable;
  operation: QueueOperation;
  record_id: string;
  payload: Record<string, unknown>;
  entered_by: EnteredBy;
}): Promise<OfflineQueueItem> {
  const item: OfflineQueueItem = {
    id: makeQueueId(),
    table: input.table,
    operation: input.operation,
    record_id: input.record_id,
    payload: input.payload,
    entered_by: input.entered_by,
    created_at: nowISTISO(),
    attempts: 0,
  };

  const db = await getDB();
  if (db) {
    await db.put(STORE_NAME, item);
  } else {
    const list = readFallback();
    list.push(item);
    writeFallback(list);
  }
  return item;
}

const TABLE_FLUSH_ORDER: Record<QueueTable, number> = {
  weavers: 1,
  looms: 2,
  loans: 3,
  expenses: 4,
  warps: 5,
  daily_counts: 6,
  owed_entries: 7,
  wage_weeks: 8,
  to_buy: 9,
  loan_payments: 10,
  activity_log: 11,
};

function compareQueueItems(a: OfflineQueueItem, b: OfflineQueueItem): number {
  const timeCmp = a.created_at.localeCompare(b.created_at);
  if (timeCmp !== 0) return timeCmp;
  return (TABLE_FLUSH_ORDER[a.table] ?? 99) - (TABLE_FLUSH_ORDER[b.table] ?? 99);
}

export async function getPendingQueueItems(): Promise<OfflineQueueItem[]> {
  const db = await getDB();
  if (db) {
    const all = (await db.getAll(STORE_NAME)) as OfflineQueueItem[];
    return all.sort(compareQueueItems);
  }
  return readFallback().sort(compareQueueItems);
}

export async function getPendingQueueCount(): Promise<number> {
  const items = await getPendingQueueItems();
  return items.length;
}

export async function removeQueueItem(id: string): Promise<void> {
  const db = await getDB();
  if (db) {
    await db.delete(STORE_NAME, id);
  } else {
    writeFallback(readFallback().filter((item) => item.id !== id));
  }
}

export async function incrementQueueAttempts(id: string): Promise<void> {
  const db = await getDB();
  if (db) {
    const existing = (await db.get(STORE_NAME, id)) as OfflineQueueItem | undefined;
    if (existing) {
      await db.put(STORE_NAME, { ...existing, attempts: existing.attempts + 1 });
    }
  } else {
    const list = readFallback().map((item) =>
      item.id === id ? { ...item, attempts: item.attempts + 1 } : item
    );
    writeFallback(list);
  }
}

export async function clearOfflineQueue(): Promise<void> {
  const db = await getDB();
  if (db) {
    await db.clear(STORE_NAME);
  } else {
    writeFallback([]);
  }
}

/**
 * Flushes all pending queue items using the provided sender callback.
 * Stops keeping items that succeed; increments attempts on failures so they retry later.
 */
export async function flushOfflineQueue(
  sender: (item: OfflineQueueItem) => Promise<{ ok: boolean }>
): Promise<{ synced: number; failed: number; remaining: number }> {
  const items = await getPendingQueueItems();
  let synced = 0;
  let failed = 0;

  for (const item of items) {
    try {
      const res = await sender(item);
      if (res.ok) {
        await removeQueueItem(item.id);
        synced += 1;
      } else {
        await incrementQueueAttempts(item.id);
        failed += 1;
      }
    } catch {
      await incrementQueueAttempts(item.id);
      failed += 1;
    }
  }

  const remaining = await getPendingQueueCount();
  return { synced, failed, remaining };
}
