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
  unit_id: string;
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
  unit_id: string;
  table: QueueTable;
  operation: QueueOperation;
  record_id: string;
  payload: Record<string, unknown>;
  entered_by: EnteredBy;
}): Promise<OfflineQueueItem> {
  const item: OfflineQueueItem = {
    id: makeQueueId(),
    unit_id: input.unit_id,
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

export async function getPendingQueueItems(unitId?: string): Promise<OfflineQueueItem[]> {
  const db = await getDB();
  const all = db
    ? ((await db.getAll(STORE_NAME)) as OfflineQueueItem[])
    : readFallback();
  // Security (QA-002): isolate queued writes per unit_id so shared phones never leak across orgs.
  const scoped = unitId ? all.filter((item) => item.unit_id === unitId) : all;
  return scoped.sort(compareQueueItems);
}

export async function getPendingQueueCount(unitId?: string): Promise<number> {
  const items = await getPendingQueueItems(unitId);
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

export async function clearOfflineQueue(unitId?: string): Promise<void> {
  if (unitId) {
    const items = await getPendingQueueItems(unitId);
    for (const item of items) {
      await removeQueueItem(item.id);
    }
    return;
  }
  const db = await getDB();
  if (db) {
    await db.clear(STORE_NAME);
  } else {
    writeFallback([]);
  }
}

/**
 * Flushes all pending queue items using the provided sender callback.
 * When unitId is provided, only items owned by that unit are flushed and counted.
 */
export async function flushOfflineQueue(
  sender: (item: OfflineQueueItem) => Promise<{ ok: boolean }>,
  unitId?: string
): Promise<{ synced: number; failed: number; remaining: number }> {
  const items = await getPendingQueueItems(unitId);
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

  const remaining = await getPendingQueueCount(unitId);
  return { synced, failed, remaining };
}
