import type { AutoFareResult, FareCalculateRequest } from '@shared/types';
import {
  calculateOfflineAutoFare,
  isBrowserOffline,
  shouldUseOfflineFallback,
} from './offlineData';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

/**
 * Calls the deterministic backend Auto Fare Shield API, seamlessly falling back
 * to identical client-side tariff math when offline.
 */
export async function calculateAutoFare(
  input: FareCalculateRequest,
  signal?: AbortSignal,
): Promise<AutoFareResult> {
  if (isBrowserOffline()) {
    return calculateOfflineAutoFare(input);
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/fare/calculate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(input),
      signal,
    });

    if (!response.ok) {
      let errorMessage = `Unable to calculate fare (HTTP ${response.status}).`;
      try {
        const errBody = (await response.json()) as { error?: string };
        if (errBody?.error) {
          errorMessage = errBody.error;
        }
      } catch {
        // Ignore JSON parse errors on non-JSON error responses.
      }
      throw new Error(errorMessage);
    }

    return (await response.json()) as AutoFareResult;
  } catch (error) {
    if (shouldUseOfflineFallback(error)) {
      return calculateOfflineAutoFare(input);
    }
    throw error;
  }
}
