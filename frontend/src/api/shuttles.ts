import {
  getOfflineShuttles,
  isBrowserOffline,
  shouldUseOfflineFallback,
} from './offlineData';

export interface ShuttleRouteRecord {
  id: string;
  routeNumber: string;
  metroStation: string;
  origin: string;
  destination: string;
  viaStops: string[];
  boardingPoint: string;
  fareNote: string;
  liveEtaStatus: 'unavailable';
  dataType: 'verified_static';
}

export interface ShuttleMatchResponse {
  routes: ShuttleRouteRecord[];
  total: number;
  filters: {
    destination: string | null;
    station: string | null;
  };
  dataType: 'verified_static';
  liveTimingAvailable: false;
}

export interface FetchShuttlesParams {
  destination?: string;
  station?: string;
  signal?: AbortSignal;
}

const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8080'
).replace(/\/$/, '');

/**
 * Fetches verified static PMPML feeder shuttle routes with offline bundled data fallback.
 */
export async function fetchShuttles({
  destination,
  station,
  signal,
}: FetchShuttlesParams = {}): Promise<ShuttleMatchResponse> {
  if (isBrowserOffline()) {
    return getOfflineShuttles({ destination, station });
  }

  const params = new URLSearchParams();
  const trimmedDest = destination?.trim();
  const trimmedStation = station?.trim();

  if (trimmedDest) {
    params.set('destination', trimmedDest);
  }
  if (trimmedStation) {
    params.set('station', trimmedStation);
  }

  const queryString = params.toString();
  const url = `${API_BASE_URL}/api/shuttles${queryString ? `?${queryString}` : ''}`;

  try {
    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error(`Failed to load shuttle routes (${response.status})`);
    }

    return (await response.json()) as ShuttleMatchResponse;
  } catch (error) {
    if (shouldUseOfflineFallback(error)) {
      return getOfflineShuttles({ destination, station });
    }
    throw error;
  }
}
