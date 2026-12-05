import type {
  AutoFareResult,
  DistrictCourtInterchangeResponse,
  FareCalculateRequest,
  StationsDatasetResponse,
  TargetInterchangeLine,
} from '@shared/types';
import stationsJson from '@shared/data/stations.json';
import interchangeJson from '@shared/data/interchange.json';
import shuttlesJson from '@shared/data/shuttles.json';
import tariffJson from '@shared/data/tariff.json';
import {
  calculateAutoFareOffline,
  type PuneRtaTariffConfig,
} from '@/lib/offlineFareCalculator';
import type { ShuttleMatchResponse, ShuttleRouteRecord } from './shuttles';

/**
 * Returns true when the browser explicitly reports offline status.
 */
export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * Returns true when an error represents an offline condition or network fetch failure.
 */
export function shouldUseOfflineFallback(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return false;
  }
  if (isBrowserOffline()) {
    return true;
  }
  return error instanceof TypeError;
}

/**
 * Returns bundled verified Pink Line stations dataset for offline use.
 */
export function getOfflineStations(): StationsDatasetResponse {
  const dataset = stationsJson as Omit<StationsDatasetResponse, 'count' | 'totalStations'>;
  return {
    ...dataset,
    count: dataset.stations.length,
    totalStations: dataset.stations.length,
  };
}

/**
 * Returns bundled verified District Court interchange instructions for offline use.
 */
export function getOfflineInterchange(
  targetLine?: TargetInterchangeLine,
): DistrictCourtInterchangeResponse {
  const dataset = interchangeJson as DistrictCourtInterchangeResponse;
  if (!targetLine) {
    return dataset;
  }
  return {
    ...dataset,
    selectedTargetLine: targetLine,
    connectingLines: dataset.connectingLines.filter((conn) => conn.line === targetLine),
    steps: dataset.steps.filter((step) => step.applicableLines.includes(targetLine)),
  };
}

/**
 * Filters bundled verified PMPML shuttle routes offline using identical matching rules.
 */
export function getOfflineShuttles(filters?: {
  destination?: string;
  station?: string;
}): ShuttleMatchResponse {
  const allRoutes = shuttlesJson as ShuttleRouteRecord[];
  const destQuery = filters?.destination?.trim().toLowerCase() ?? '';
  const stationQuery = filters?.station?.trim().toLowerCase() ?? '';

  const filtered = allRoutes.filter((route) => {
    const matchesStation =
      !stationQuery ||
      route.metroStation.toLowerCase().includes(stationQuery) ||
      route.origin.toLowerCase().includes(stationQuery);

    if (!matchesStation) {
      return false;
    }

    if (!destQuery) {
      return true;
    }

    return (
      route.destination.toLowerCase().includes(destQuery) ||
      route.routeNumber.toLowerCase().includes(destQuery) ||
      route.viaStops.some((stop) => stop.toLowerCase().includes(destQuery))
    );
  });

  return {
    routes: filtered,
    total: filtered.length,
    filters: {
      destination: filters?.destination?.trim() || null,
      station: filters?.station?.trim() || null,
    },
    dataType: 'verified_static',
    liveTimingAvailable: false,
  };
}

/**
 * Calculates deterministic auto fare offline using bundled Pune RTA tariff rules.
 */
export function calculateOfflineAutoFare(input: FareCalculateRequest): AutoFareResult {
  return calculateAutoFareOffline(input, tariffJson as PuneRtaTariffConfig);
}
