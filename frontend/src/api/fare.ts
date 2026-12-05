export interface CalculateFarePayload {
  distanceKm: number;
  quotedFareInr?: number;
  isNightTariff?: boolean;
  luggageCount?: number;
}

export interface AutoFareResponse {
  currency: 'INR';
  input: {
    distanceKm: number;
    quotedFareInr: number | null;
    isNightTariff: boolean;
    luggageCount: number;
  };
  breakdown: {
    baseFareInr: number;
    baseDistanceKm: number;
    additionalDistanceKm: number;
    additionalDistanceFareInr: number;
    nightSurchargeInr: number;
    luggageFeeInr: number;
    totalEstimatedFareInr: number;
  };
  comparison: {
    quotedFareInr: number;
    differenceInr: number;
    overchargeAmountInr: number;
    overchargePercentage: number;
    isOvercharged: boolean;
    status: 'overcharged' | 'fair' | 'below_estimate';
  } | null;
  tariff: {
    effectiveFrom: string;
    source: string;
    nightHours: { start: string; end: string };
    nightSurchargePercent: number;
    perKmRateInr: number;
    luggageFeePerItemInr: number;
  };
  isDeterministic: true;
  disclaimer: string;
}

const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8080'
).replace(/\/$/, '');

/**
 * Calls the deterministic Pune RTA auto-fare calculator on the backend.
 */
export async function calculateAutoFare(
  payload: CalculateFarePayload,
  signal?: AbortSignal,
): Promise<AutoFareResponse> {
  const response = await fetch(`${API_BASE_URL}/api/fare/calculate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    let message = `Unable to calculate fare (HTTP ${response.status})`;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) {
        message = body.error;
      }
    } catch {
      // ignore non-JSON error
    }
    throw new Error(message);
  }

  return (await response.json()) as AutoFareResponse;
}
