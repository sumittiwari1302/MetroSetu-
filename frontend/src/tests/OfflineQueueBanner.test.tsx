import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OfflineQueueBanner } from '@/components/layout/OfflineQueueBanner';
import {
  clear,
  enqueue,
  list,
  resetOfflineQueueForTests,
} from '@/lib/offlineQueue';

describe('OfflineQueueBanner', () => {
  beforeEach(async () => {
    resetOfflineQueueForTests();
    await clear();
    Object.defineProperty(navigator, 'onLine', {
      value: true,
      configurable: true,
    });
  });

  it('displays pending count, allows inspecting and deleting queued items, and retries on online event', async () => {
    await enqueue(
      'assistant_query',
      { query: 'District Court interchange', language: 'en' },
      'District Court interchange'
    );
    await enqueue(
      'complaint_draft',
      { category: 'auto_fare', language: 'en', quotedFareInr: 120, estimatedFareInr: 70 },
      'RTO complaint (EN)'
    );

    const retryHandler = vi.fn().mockResolvedValue(undefined);
    render(<OfflineQueueBanner onRetryAction={retryHandler} />);

    expect(
      await screen.findByText(/2 queued actions ready to retry/i)
    ).toBeInTheDocument();

    // Inspect queue
    fireEvent.click(screen.getByRole('button', { name: 'Inspect queue' }));
    expect(screen.getByText('District Court interchange')).toBeInTheDocument();
    expect(screen.getByText('RTO complaint (EN)')).toBeInTheDocument();

    // Remove one item
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remove queued item District Court interchange',
      })
    );
    await waitFor(async () => {
      expect(await list()).toHaveLength(1);
    });

    // Trigger browser online event to auto-retry remaining item
    fireEvent(window, new Event('online'));

    await waitFor(() => {
      expect(retryHandler).toHaveBeenCalledTimes(1);
    });
    expect(
      await screen.findByText(/Retried queue: 1 succeeded, 0 remaining\./i)
    ).toBeInTheDocument();
  });

  it('clears all queued items when Clear all is clicked', async () => {
    await enqueue('assistant_query', { query: 'Q1', language: 'en' }, 'Q1');
    render(<OfflineQueueBanner />);

    expect(
      await screen.findByText(/1 queued action ready to retry/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Inspect queue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));

    await waitFor(async () => {
      expect(await list()).toHaveLength(0);
    });
  });
});
