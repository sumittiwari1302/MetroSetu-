import type {
  DistrictCourtInterchangeResponse,
  TargetInterchangeLine,
} from '@shared/types';
import {
  getOfflineInterchange,
  isBrowserOffline,
  shouldUseOfflineFallback,
} from './offlineData';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

/**
 * Fetches verified District Court interchange instructions with offline static data fallback.
 */
export async function fetchDistrictCourtInterchange(
  targetLine?: TargetInterchangeLine,
  signal?: AbortSignal,
): Promise<DistrictCourtInterchangeResponse> {
  if (isBrowserOffline()) {
    return getOfflineInterchange(targetLine);
  }

  const query = targetLine ? `?line=${encodeURIComponent(targetLine)}` : '';

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/interchange/district-court${query}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal,
      },
    );

    if (!response.ok) {
      throw new Error(
        `Unable to load District Court interchange guide (HTTP ${response.status}).`,
      );
    }

    const payload = (await response.json()) as DistrictCourtInterchangeResponse;

    if (!Array.isArray(payload.steps)) {
      throw new Error('Invalid interchange dataset format received from server.');
    }

    return payload;
  } catch (error) {
    if (shouldUseOfflineFallback(error)) {
      return getOfflineInterchange(targetLine);
    }
    throw error;
  }
}
