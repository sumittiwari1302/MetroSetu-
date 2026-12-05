import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clear,
  enqueue,
  list,
  processQueue,
  remove,
  resetOfflineQueueForTests,
} from '@/lib/offlineQueue';

describe('offlineQueue (IndexedDB)', () => {
  beforeEach(async () => {
    resetOfflineQueueForTests();
    await clear();
  });

  it('enqueues, lists, and persists items in IndexedDB across DB handle resets', async () => {
    const first = await enqueue(
      'assistant_query',
      { query: 'Pink line status', language: 'en' },
      'Pink line status'
    );
    const second = await enqueue(
      'complaint_draft',
      { category: 'auto_fare', language: 'mr', quotedFareInr: 120, estimatedFareInr: 70 },
      'RTO complaint (MR)'
    );

    // Simulate reload by resetting cached DB handle
    resetOfflineQueueForTests();

    const items = await list();
    expect(items).toHaveLength(2);
    expect(items.map((item) => item.id)).toEqual([first.id, second.id]);
    expect(items[0].type).toBe('assistant_query');
    expect(items[1].type).toBe('complaint_draft');
  });

  it('removes individual items and clears all items', async () => {
    const first = await enqueue('assistant_query', { query: 'Q1', language: 'en' }, 'Q1');
    await enqueue('assistant_query', { query: 'Q2', language: 'en' }, 'Q2');

    await remove(first.id);
    let items = await list();
    expect(items).toHaveLength(1);
    expect(items[0].label).toBe('Q2');

    await clear();
    items = await list();
    expect(items).toHaveLength(0);
  });

  it('processes queued items, removes succeeded items, and retains failed items with attempt count', async () => {
    await enqueue('assistant_query', { query: 'Success', language: 'en' }, 'Success');
    await enqueue('assistant_query', { query: 'Fail', language: 'en' }, 'Fail');

    const handler = vi.fn(async (item) => {
      if (item.label === 'Fail') {
        throw new Error('Still offline');
      }
    });

    const summary = await processQueue(handler);

    expect(summary).toEqual({ processed: 1, failed: 1 });
    expect(handler).toHaveBeenCalledTimes(2);

    const remaining = await list();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].label).toBe('Fail');
    expect(remaining[0].attempts).toBe(1);
    expect(remaining[0].lastError).toBe('Still offline');
  });
});
