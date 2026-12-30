import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearOfflineQueue,
  enqueueOfflineOp,
  flushOfflineQueue,
  getPendingQueueCount,
  getPendingQueueItems,
} from './offlineQueue';
import { buildFullExportCSV, escapeCSVCell } from './csvExport';
import { createSeedDatabase } from '../store/WeaveStore';

describe('Offline Queue', () => {
  beforeEach(async () => {
    await clearOfflineQueue();
  });

  it('enqueues offline operations and tracks pending count', async () => {
    expect(await getPendingQueueCount('unit-a')).toBe(0);

    await enqueueOfflineOp({
      unit_id: 'unit-a',
      table: 'daily_counts',
      operation: 'upsert',
      record_id: 'dc-1',
      payload: { id: 'dc-1', sarees_count: 3 },
      entered_by: 'Owner',
    });
    await enqueueOfflineOp({
      unit_id: 'unit-a',
      table: 'owed_entries',
      operation: 'upsert',
      record_id: 'ow-1',
      payload: { id: 'ow-1', amount: 5000 },
      entered_by: 'Helper',
    });

    expect(await getPendingQueueCount('unit-a')).toBe(2);
    const items = await getPendingQueueItems('unit-a');
    expect(items[0].entered_by).toBe('Owner');
    expect(items[1].entered_by).toBe('Helper');
  });

  it('isolates offline queue operations per unit_id across shared devices (QA-002)', async () => {
    await enqueueOfflineOp({
      unit_id: 'unit-a',
      table: 'daily_counts',
      operation: 'upsert',
      record_id: 'dc-a',
      payload: { id: 'dc-a', unit_id: 'unit-a', sarees_count: 4 },
      entered_by: 'Owner',
    });
    await enqueueOfflineOp({
      unit_id: 'unit-b',
      table: 'daily_counts',
      operation: 'upsert',
      record_id: 'dc-b',
      payload: { id: 'dc-b', unit_id: 'unit-b', sarees_count: 2 },
      entered_by: 'Helper',
    });

    expect(await getPendingQueueCount('unit-a')).toBe(1);
    expect(await getPendingQueueCount('unit-b')).toBe(1);

    const flushedIds: string[] = [];
    const resB = await flushOfflineQueue(async (item) => {
      flushedIds.push(item.record_id);
      return { ok: true };
    }, 'unit-b');

    expect(resB).toEqual({ synced: 1, failed: 0, remaining: 0 });
    expect(flushedIds).toEqual(['dc-b']);
    expect(await getPendingQueueCount('unit-a')).toBe(1);
  });

  it('flushes succeeded items and keeps failed items with incremented attempts', async () => {
    await enqueueOfflineOp({
      unit_id: 'unit-a',
      table: 'expenses',
      operation: 'upsert',
      record_id: 'ex-ok',
      payload: { id: 'ex-ok' },
      entered_by: 'Owner',
    });
    await enqueueOfflineOp({
      unit_id: 'unit-a',
      table: 'expenses',
      operation: 'upsert',
      record_id: 'ex-fail',
      payload: { id: 'ex-fail' },
      entered_by: 'Helper',
    });

    const result = await flushOfflineQueue(async (item) => ({
      ok: item.record_id === 'ex-ok',
    }), 'unit-a');

    expect(result).toEqual({ synced: 1, failed: 1, remaining: 1 });
    const remaining = await getPendingQueueItems('unit-a');
    expect(remaining).toHaveLength(1);
    expect(remaining[0].record_id).toBe('ex-fail');
    expect(remaining[0].attempts).toBe(1);
  });
});

describe('Full CSV Export', () => {
  it('escapes quotes, commas, newlines and neutralizes formula prefixes', () => {
    expect(escapeCSVCell('Red, Gold')).toBe('"Red, Gold"');
    expect(escapeCSVCell('Say "Hi"')).toBe('"Say ""Hi"""');
    expect(escapeCSVCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCSVCell(-1200)).toBe('-1200');
  });

  it('exports all tables including Telugu text and soft-deleted rows', () => {
    const db = createSeedDatabase();
    db.to_buy.push({
      id: 'buy-te-1',
      unit_id: 'unit-ap-01',
      item_name: 'పట్టు నూలు, జరీ',
      is_bought: false,
      expense_id: null,
      notes: 'urgent',
      created_at: '2026-12-26T10:00:00+05:30',
      updated_at: '2026-12-26T10:00:00+05:30',
      deleted_at: '2026-12-26T11:00:00+05:30',
      entered_by: 'Helper',
    });

    const csv = buildFullExportCSV(db);
    expect(csv.startsWith('table,id,date,type_or_category')).toBe(true);
    expect(csv).toContain('Loom 1');
    expect(csv).toContain('Loom 8');
    expect(csv).toContain('"పట్టు నూలు, జరీ"');
    expect(csv).toContain('2026-12-26T11:00:00+05:30');
    expect(csv).toContain('Helper');
  });
});
