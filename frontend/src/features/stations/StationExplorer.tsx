import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { PinkLineStation, StationsDatasetResponse } from '@shared/types';
import { fetchStations } from '@/api/stations';
import { useOnlineStatus } from '@/components/layout/OnlineStatusBadge';
import {
  AlertBanner,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
} from '@/components/ui';
import { StationCard } from './StationCard';

function matchesStationQuery(station: PinkLineStation, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;

  return (
    station.code.toLowerCase().includes(query) ||
    station.names.en.toLowerCase().includes(query) ||
    station.names.mr.toLowerCase().includes(query) ||
    station.names.hi.toLowerCase().includes(query)
  );
}

function formatVerifiedTimestamp(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function StationExplorer() {
  const isOnline = useOnlineStatus();
  const [dataset, setDataset] = useState<StationsDatasetResponse | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStation, setSelectedStation] = useState<PinkLineStation | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadStations = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const data = await fetchStations(signal);
      setDataset(data);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to load Pink Line station statuses.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadStations(controller.signal);
    return () => controller.abort();
  }, [loadStations]);

  const stations = useMemo(() => dataset?.stations ?? [], [dataset]);

  const filteredStations = useMemo(
    () => stations.filter((station) => matchesStationQuery(station, searchQuery)),
    [stations, searchQuery]
  );

  return (
    <section aria-labelledby="station-explorer-heading" className="w-full space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="station-explorer-heading"
            className="text-xl font-semibold tracking-tight text-slate-900"
          >
            Pink Line Station Intelligence
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Search stations in English, Marathi, or Hindi to check operational or skipped status.
          </p>
        </div>

        {dataset?.lastVerifiedAt && (
          <div data-testid="last-verified-label">
            <Badge variant="verified">
              Verified static info (not live tracking) · Last verified:{' '}
              {formatVerifiedTimestamp(dataset.lastVerifiedAt)}
            </Badge>
          </div>
        )}
      </div>

      {!isOnline && (
        <AlertBanner tone="warning" role="status" title="Offline Mode — Using cached verified data">
          Showing cached static Pink Line station status (not live train tracking).
        </AlertBanner>
      )}

      <Input
        id="station-search"
        type="search"
        label="Search Pink Line stations"
        leadingIcon={<Search className="h-4 w-4" />}
        value={searchQuery}
        onChange={(event) => setSearchQuery(event.target.value)}
        placeholder="Search in English, मराठी, or हिन्दी..."
      />

      {selectedStation?.status === 'skipped' && (
        <AlertBanner
          tone="warning"
          title={`Skipped Station Warning: ${selectedStation.names.en} (${selectedStation.code}) is currently non-operational.`}
        >
          {selectedStation.verifiedAlternativeNotes ? (
            <p className="mt-1">
              <span className="font-semibold">Verified alternative: </span>
              {selectedStation.verifiedAlternativeNotes}
            </p>
          ) : (
            <p className="mt-1 font-medium">
              No verified alternative stop is listed for this station.
            </p>
          )}
        </AlertBanner>
      )}

      {isLoading && <LoadingSkeleton lines={4} />}

      {!isLoading && errorMessage && (
        <ErrorState
          title="Could not load station statuses"
          message={errorMessage}
          onRetry={() => void loadStations()}
        />
      )}

      {!isLoading && !errorMessage && filteredStations.length === 0 && (
        <EmptyState
          title="No matching stations found"
          description="Try another English, Marathi, or Hindi station name."
          action={
            searchQuery ? (
              <Button variant="secondary" size="sm" onClick={() => setSearchQuery('')}>
                Clear search
              </Button>
            ) : undefined
          }
        />
      )}

      {!isLoading && !errorMessage && filteredStations.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {filteredStations.map((station) => (
            <StationCard
              key={station.id}
              station={station}
              isSelected={selectedStation?.id === station.id}
              onSelect={setSelectedStation}
            />
          ))}
        </div>
      )}
    </section>
  );
}
