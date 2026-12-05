import type { StationsDatasetResponse } from '@shared/types';
import {
  getOfflineStations,
  isBrowserOffline,
  shouldUseOfflineFallback,
} from './offlineData';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

/**
 * Fetches verified Pink Line station statuses with offline cached static data fallback.
 */
export async function fetchStations(
  signal?: AbortSignal,
): Promise<StationsDatasetResponse> {
  if (isBrowserOffline()) {
    return getOfflineStations();
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/stations`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });

    if (!response.ok) {
      throw new Error(`Unable to load station status (HTTP ${response.status}).`);
    }

    const payload = (await response.json()) as StationsDatasetResponse;

    if (!Array.isArray(payload.stations)) {
      throw new Error('Invalid station dataset format received from server.');
    }

    return payload;
  } catch (error) {
    if (shouldUseOfflineFallback(error)) {
      return getOfflineStations();
    }
    throw error;
  }
}
