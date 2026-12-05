import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import type { ComplaintDraftRequest, SupportedLanguage } from '@shared/types';
import { createComplaintDraft } from '@/api/complaints';
import { queryAssistant } from '@/api/assistant';
import { AlertBanner, Badge, Button, Card } from '@/components/ui';
import {
  clear,
  list,
  processQueue,
  remove,
  subscribeOfflineQueue,
  type QueuedAction,
} from '@/lib/offlineQueue';

export interface OfflineQueueBannerProps {
  className?: string;
  onRetryAction?: (item: QueuedAction) => Promise<void>;
}

async function defaultRetryHandler(item: QueuedAction): Promise<void> {
  if (item.type === 'assistant_query') {
    const payload = item.payload as {
      query: string;
      language: SupportedLanguage;
    };
    await queryAssistant(payload);
    return;
  }

  if (item.type === 'complaint_draft') {
    const payload = item.payload as ComplaintDraftRequest;
    await createComplaintDraft(payload);
  }
}

export function OfflineQueueBanner({
  className = '',
  onRetryAction,
}: OfflineQueueBannerProps) {
  const [items, setItems] = useState<QueuedAction[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isRetrying, setIsRetrying] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [lastSummary, setLastSummary] = useState<string | null>(null);

  const refreshItems = useCallback(async () => {
    const queued = await list();
    setItems(queued);
  }, []);

  const handleRetryAll = useCallback(async () => {
    setIsRetrying(true);
    setLastSummary(null);
    try {
      const handler = onRetryAction ?? defaultRetryHandler;
      const result = await processQueue(handler);
      if (result.processed > 0 || result.failed > 0) {
        setLastSummary(
          `Retried queue: ${result.processed} succeeded, ${result.failed} remaining.`
        );
      }
      await refreshItems();
    } finally {
      setIsRetrying(false);
    }
  }, [onRetryAction, refreshItems]);

  useEffect(() => {
    void refreshItems();
    const unsubscribe = subscribeOfflineQueue(() => {
      void refreshItems();
    });

    const handleOnline = () => {
      setIsOnline(true);
      void handleRetryAll();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsubscribe();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [handleRetryAll, refreshItems]);

  if (items.length === 0 && !lastSummary) {
    return null;
  }

  if (items.length === 0 && lastSummary) {
    return (
      <div className={className}>
        <AlertBanner tone="success" title="Offline queue synced">
          {lastSummary}
        </AlertBanner>
      </div>
    );
  }

  return (
    <div className={className} data-testid="offline-queue-banner">
      <AlertBanner
        tone="info"
        title={
          isOnline
            ? `${items.length} queued action${items.length === 1 ? '' : 's'} ready to retry`
            : `${items.length} action${items.length === 1 ? '' : 's'} saved for when online`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded((prev) => !prev)}
            >
              {isExpanded ? 'Hide queue' : 'Inspect queue'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!isOnline || isRetrying}
              onClick={() => void handleRetryAll()}
            >
              <RefreshCw
                className={`h-4 w-4 ${isRetrying ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRetrying ? 'Retrying...' : 'Retry now'}</span>
            </Button>
          </div>
        }
      >
        <p className="text-sm">
          {isOnline
            ? 'Connection restored. Retry your saved queries or drafts.'
            : 'You are offline. Saved queries and drafts persist across reloads.'}
        </p>
        {lastSummary && <p className="mt-1 text-xs font-medium">{lastSummary}</p>}
      </AlertBanner>

      {isExpanded && (
        <Card tone="default" padding="sm" className="mt-2 space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Pending Offline Actions ({items.length})
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void clear()}
            >
              Clear all
            </Button>
          </div>

          <ul className="divide-y divide-slate-200">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 px-1 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral" showIcon={false}>
                      {item.type === 'assistant_query' ? 'Assistant' : 'Complaint'}
                    </Badge>
                    <span className="truncate font-medium text-slate-900">
                      {item.label}
                    </span>
                  </div>
                  {item.lastError && (
                    <p className="mt-0.5 text-xs text-red-700">
                      Last error: {item.lastError} (attempts: {item.attempts})
                    </p>
                  )}
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove queued item ${item.label}`}
                  onClick={() => void remove(item.id)}
                >
                  <Trash2 className="h-4 w-4 text-slate-600" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
