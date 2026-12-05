import { useEffect, useState } from 'react';
import { Bus, Search, ShieldCheck, X } from 'lucide-react';
import {
  AlertBanner,
  Button,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
} from '@/components/ui';
import { fetchShuttles, type ShuttleRouteRecord } from '@/api/shuttles';
import { useOnlineStatus } from '@/components/layout/OnlineStatusBadge';
import { ShuttleCard } from './ShuttleCard';

export interface ShuttleDiscoveryProps {
  onFallbackToAutoFare?: (destination?: string) => void;
}

const HUB_QUICK_FILTERS = [
  { label: 'All Hubs', value: '' },
  { label: 'Wakad Chowk', value: 'Wakad Chowk' },
  { label: 'TCS Maan', value: 'TCS Maan' },
] as const;

/**
 * Last-Mile PMPML Shuttle discovery interface with destination search, hub quick-filters,
 * and Auto Fare Shield fallback when no verified shuttle matches.
 */
export function ShuttleDiscovery({ onFallbackToAutoFare }: ShuttleDiscoveryProps) {
  const isOnline = useOnlineStatus();
  const [destination, setDestination] = useState('');
  const [selectedStation, setSelectedStation] = useState('');
  const [routes, setRoutes] = useState<ShuttleRouteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const timer = window.setTimeout(async () => {
      try {
        const result = await fetchShuttles({
          destination,
          station: selectedStation,
          signal: controller.signal,
        });
        setRoutes(result.routes);
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          return;
        }
        setError(err instanceof Error ? err.message : 'Unable to load shuttle routes.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 120);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [destination, selectedStation, reloadToken]);

  const handleClearFilters = () => {
    setDestination('');
    setSelectedStation('');
  };

  return (
    <section aria-labelledby="shuttle-discovery-heading" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2
          id="shuttle-discovery-heading"
          className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
        >
          Last-Mile Shuttle Discovery
        </h2>
        <p className="text-sm text-slate-600">
          Search verified PMPML feeder routes from Pune Metro Pink Line hubs before taking an auto.
        </p>
      </div>

      {!isOnline ? (
        <AlertBanner tone="warning" role="status" title="Offline Mode — Using cached verified data">
          Showing cached static PMPML feeder routes. Live bus arrival countdowns are unavailable offline.
        </AlertBanner>
      ) : (
        <AlertBanner tone="info" title="Verified Static Route Directory">
          Live bus arrival countdowns are not available. Verify exact boarding bays and schedules at
          the station feeder stop.
        </AlertBanner>
      )}

      <div className="flex flex-col gap-3 rounded-card border border-slate-200 bg-surface-card p-4 shadow-card">
        <div className="relative">
          <Input
            label="Destination, stop, or route number"
            type="search"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="e.g. Akurdi, Dange Chowk, Megapolis, 56"
            leadingIcon={<Search className="h-4 w-4" />}
            helperText="Filter by destination area, intermediate stop, or PMPML route number."
          />
          {destination ? (
            <button
              type="button"
              onClick={() => setDestination('')}
              aria-label="Clear destination search"
              className="absolute right-2.5 top-[34px] inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-control text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-metro-purple"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Quick-filter by Metro Hub
          </span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Metro hub quick filters">
            {HUB_QUICK_FILTERS.map((hub) => {
              const isSelected = selectedStation === hub.value;
              return (
                <button
                  key={hub.label}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedStation(hub.value)}
                  className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-metro-purple focus-visible:ring-offset-2 ${
                    isSelected
                      ? 'border-metro-pink-dark bg-metro-pink-dark text-white'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {hub.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Loading shuttle routes">
          <LoadingSkeleton lines={4} />
          <LoadingSkeleton lines={4} />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load verified shuttle routes"
          message={error}
          onRetry={() => setReloadToken((n) => n + 1)}
        />
      ) : routes.length === 0 ? (
        <EmptyState
          icon={<Bus className="h-6 w-6" aria-hidden="true" />}
          title="No verified PMPML shuttle found for this search"
          description="No verified feeder route matches your destination or hub filter. Use Auto Fare Shield to check the official Pune RTO metered auto fare instead of overpaying."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {onFallbackToAutoFare ? (
                <Button
                  variant="primary"
                  onClick={() => onFallbackToAutoFare(destination.trim() || undefined)}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Check Auto Fare Shield
                </Button>
              ) : null}
              <Button variant="secondary" onClick={handleClearFilters}>
                Clear search filters
              </Button>
            </div>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium text-slate-700" aria-live="polite">
            Showing {routes.length} verified {routes.length === 1 ? 'route' : 'routes'}
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {routes.map((route) => (
              <ShuttleCard key={route.id} route={route} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
