export const MAX_TRIP_DISTANCE_KM = 200;
export const MAX_QUOTED_FARE_INR = 10000;
export const MAX_LUGGAGE_ITEMS = 20;

export interface NightHoursWindow {
  start: string;
  end: string;
}

export interface PuneRtaTariff {
  currency: 'INR';
  baseFareInr: number;
  baseDistanceKm: number;
  perKmRateInr: number;
  nightSurchargePercent: number;
  nightHours: NightHoursWindow;
  luggageFeePerItemInr: number;
  effectiveFrom: string;
  source: string;
  disclaimer: string;
}

export interface AutoFareInput {
  distanceKm: number;
  quotedFareInr?: number;
  isNightTariff?: boolean;
  luggageCount?: number;
}

export interface AutoFareBreakdown {
  baseFareInr: number;
  baseDistanceKm: number;
  additionalDistanceKm: number;
  additionalDistanceFareInr: number;
  nightSurchargeInr: number;
  luggageFeeInr: number;
  totalEstimatedFareInr: number;
}

export type FareComparisonStatus = 'overcharged' | 'fair' | 'below_estimate';

export interface AutoFareComparison {
  quotedFareInr: number;
  differenceInr: number;
  overchargeAmountInr: number;
  overchargePercentage: number;
  isOvercharged: boolean;
  status: FareComparisonStatus;
}

export interface AutoFareResult {
  currency: 'INR';
  input: {
    distanceKm: number;
    quotedFareInr: number | null;
    isNightTariff: boolean;
    luggageCount: number;
  };
  breakdown: AutoFareBreakdown;
  comparison: AutoFareComparison | null;
  tariff: {
    effectiveFrom: string;
    source: string;
    nightHours: NightHoursWindow;
    nightSurchargePercent: number;
    perKmRateInr: number;
    luggageFeePerItemInr: number;
  };
  isDeterministic: true;
  disclaimer: string;
}

export class FareValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FareValidationError';
  }
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const epsilon = value >= 0 ? Number.EPSILON : -Number.EPSILON;
  return Math.round((value + epsilon) * factor) / factor;
}

function roundCurrency(value: number): number {
  return roundTo(value, 2);
}

function assertFiniteNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new FareValidationError(`${fieldName} must be a finite number`);
  }
  return value;
}

function validateInput(input: AutoFareInput): {
  distanceKm: number;
  quotedFareInr: number | undefined;
  isNightTariff: boolean;
  luggageCount: number;
} {
  if (!input || typeof input !== 'object') {
    throw new FareValidationError('Fare calculation input must be an object');
  }

  const distanceKm = assertFiniteNumber(input.distanceKm, 'distanceKm');
  if (distanceKm <= 0) {
    throw new FareValidationError('distanceKm must be greater than 0 km');
  }
  if (distanceKm > MAX_TRIP_DISTANCE_KM) {
    throw new FareValidationError(
      `distanceKm cannot exceed ${MAX_TRIP_DISTANCE_KM} km for an auto-rickshaw trip`,
    );
  }

  let quotedFareInr: number | undefined;
  if (input.quotedFareInr !== undefined) {
    quotedFareInr = assertFiniteNumber(input.quotedFareInr, 'quotedFareInr');
    if (quotedFareInr <= 0) {
      throw new FareValidationError('quotedFareInr must be greater than ₹0');
    }
    if (quotedFareInr > MAX_QUOTED_FARE_INR) {
      throw new FareValidationError(
        `quotedFareInr cannot exceed ₹${MAX_QUOTED_FARE_INR}`,
      );
    }
  }

  const isNightTariff = input.isNightTariff ?? false;
  if (typeof isNightTariff !== 'boolean') {
    throw new FareValidationError('isNightTariff must be a boolean');
  }

  const luggageCount = input.luggageCount ?? 0;
  assertFiniteNumber(luggageCount, 'luggageCount');
  if (!Number.isInteger(luggageCount) || luggageCount < 0) {
    throw new FareValidationError('luggageCount must be a non-negative whole number');
  }
  if (luggageCount > MAX_LUGGAGE_ITEMS) {
    throw new FareValidationError(
      `luggageCount cannot exceed ${MAX_LUGGAGE_ITEMS} items`,
    );
  }

  return {
    distanceKm: roundTo(distanceKm, 4),
    quotedFareInr: quotedFareInr !== undefined ? roundCurrency(quotedFareInr) : undefined,
    isNightTariff,
    luggageCount,
  };
}

function validateTariff(tariff: PuneRtaTariff): void {
  if (!tariff || typeof tariff !== 'object') {
    throw new FareValidationError('Tariff configuration must be an object');
  }

  const baseFareInr = assertFiniteNumber(tariff.baseFareInr, 'tariff.baseFareInr');
  const baseDistanceKm = assertFiniteNumber(tariff.baseDistanceKm, 'tariff.baseDistanceKm');
  const perKmRateInr = assertFiniteNumber(tariff.perKmRateInr, 'tariff.perKmRateInr');
  const nightSurchargePercent = assertFiniteNumber(
    tariff.nightSurchargePercent,
    'tariff.nightSurchargePercent',
  );
  const luggageFeePerItemInr = assertFiniteNumber(
    tariff.luggageFeePerItemInr,
    'tariff.luggageFeePerItemInr',
  );

  if (baseFareInr < 0 || perKmRateInr < 0 || nightSurchargePercent < 0 || luggageFeePerItemInr < 0) {
    throw new FareValidationError('Tariff rates and surcharges cannot be negative');
  }
  if (baseDistanceKm <= 0) {
    throw new FareValidationError('tariff.baseDistanceKm must be greater than 0');
  }
}

/**
 * Pure, 100% deterministic Pune RTA auto-rickshaw fare calculator.
 * Reusable offline in the PWA without Node.js or external runtime dependencies.
 */
export function calculateAutoFare(
  input: AutoFareInput,
  tariff: PuneRtaTariff,
): AutoFareResult {
  const normalizedInput = validateInput(input);
  validateTariff(tariff);

  const baseFareInr = roundCurrency(tariff.baseFareInr);
  const additionalDistanceKm =
    normalizedInput.distanceKm > tariff.baseDistanceKm
      ? roundTo(normalizedInput.distanceKm - tariff.baseDistanceKm, 4)
      : 0;
  const additionalDistanceFareInr = roundCurrency(
    additionalDistanceKm * tariff.perKmRateInr,
  );

  const meterFareInr = roundCurrency(baseFareInr + additionalDistanceFareInr);
  const nightSurchargeInr = normalizedInput.isNightTariff
    ? roundCurrency(meterFareInr * (tariff.nightSurchargePercent / 100))
    : 0;
  const luggageFeeInr = roundCurrency(
    normalizedInput.luggageCount * tariff.luggageFeePerItemInr,
  );

  const totalEstimatedFareInr = roundCurrency(
    baseFareInr + additionalDistanceFareInr + nightSurchargeInr + luggageFeeInr,
  );

  let comparison: AutoFareComparison | null = null;
  if (normalizedInput.quotedFareInr !== undefined) {
    const differenceInr = roundCurrency(
      normalizedInput.quotedFareInr - totalEstimatedFareInr,
    );
    const overchargeAmountInr = differenceInr > 0 ? differenceInr : 0;
    const overchargePercentage =
      differenceInr > 0 && totalEstimatedFareInr > 0
        ? roundCurrency((differenceInr / totalEstimatedFareInr) * 100)
        : 0;
    const status: FareComparisonStatus =
      differenceInr > 0 ? 'overcharged' : differenceInr === 0 ? 'fair' : 'below_estimate';

    comparison = {
      quotedFareInr: normalizedInput.quotedFareInr,
      differenceInr,
      overchargeAmountInr,
      overchargePercentage,
      isOvercharged: differenceInr > 0,
      status,
    };
  }

  return {
    currency: tariff.currency,
    input: {
      distanceKm: normalizedInput.distanceKm,
      quotedFareInr: normalizedInput.quotedFareInr ?? null,
      isNightTariff: normalizedInput.isNightTariff,
      luggageCount: normalizedInput.luggageCount,
    },
    breakdown: {
      baseFareInr,
      baseDistanceKm: tariff.baseDistanceKm,
      additionalDistanceKm,
      additionalDistanceFareInr,
      nightSurchargeInr,
      luggageFeeInr,
      totalEstimatedFareInr,
    },
    comparison,
    tariff: {
      effectiveFrom: tariff.effectiveFrom,
      source: tariff.source,
      nightHours: tariff.nightHours,
      nightSurchargePercent: tariff.nightSurchargePercent,
      perKmRateInr: tariff.perKmRateInr,
      luggageFeePerItemInr: tariff.luggageFeePerItemInr,
    },
    isDeterministic: true,
    disclaimer: tariff.disclaimer,
  };
}
