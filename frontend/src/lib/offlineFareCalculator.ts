import type { AutoFareResult, FareCalculateRequest } from '@shared/types';
import defaultTariff from '@shared/data/tariff.json';

export const MAX_TRIP_DISTANCE_KM = 200;
export const MAX_QUOTED_FARE_INR = 10000;
export const MAX_LUGGAGE_ITEMS = 20;

export interface PuneRtaTariffConfig {
  currency: 'INR';
  baseFareInr: number;
  baseDistanceKm: number;
  perKmRateInr: number;
  nightSurchargePercent: number;
  nightHours: {
    start: string;
    end: string;
  };
  luggageFeePerItemInr: number;
  effectiveFrom: string;
  source: string;
  disclaimer: string;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const epsilon = value >= 0 ? Number.EPSILON : -Number.EPSILON;
  return Math.round((value + epsilon) * factor) / factor;
}

function roundCurrency(value: number): number {
  return roundTo(value, 2);
}

/**
 * Pure, deterministic Pune RTA auto-rickshaw fare calculation matching backend `fareCalculator.ts`.
 */
export function calculateAutoFareOffline(
  input: FareCalculateRequest,
  tariff: PuneRtaTariffConfig = defaultTariff as PuneRtaTariffConfig,
): AutoFareResult {
  if (!Number.isFinite(input.distanceKm) || input.distanceKm <= 0) {
    throw new Error('distanceKm must be greater than 0 km');
  }
  if (input.distanceKm > MAX_TRIP_DISTANCE_KM) {
    throw new Error(`distanceKm cannot exceed ${MAX_TRIP_DISTANCE_KM} km`);
  }

  const luggageItems = input.luggageItems ?? 0;
  if (!Number.isInteger(luggageItems) || luggageItems < 0 || luggageItems > MAX_LUGGAGE_ITEMS) {
    throw new Error(`luggageItems must be an integer between 0 and ${MAX_LUGGAGE_ITEMS}`);
  }

  if (
    input.quotedFareInr !== undefined &&
    (!Number.isFinite(input.quotedFareInr) ||
      input.quotedFareInr < 0 ||
      input.quotedFareInr > MAX_QUOTED_FARE_INR)
  ) {
    throw new Error(`quotedFareInr must be between ₹0 and ₹${MAX_QUOTED_FARE_INR}`);
  }

  const normalizedDistanceKm = roundTo(input.distanceKm, 4);
  const isNight = Boolean(input.isNight);

  const baseFareInr = roundCurrency(tariff.baseFareInr);
  const additionalDistanceKm =
    normalizedDistanceKm > tariff.baseDistanceKm
      ? roundTo(normalizedDistanceKm - tariff.baseDistanceKm, 4)
      : 0;
  const distanceFareInr = roundCurrency(additionalDistanceKm * tariff.perKmRateInr);

  const meterFareInr = roundCurrency(baseFareInr + distanceFareInr);
  const nightSurchargeInr = isNight
    ? roundCurrency(meterFareInr * (tariff.nightSurchargePercent / 100))
    : 0;
  const luggageFeeInr = roundCurrency(luggageItems * tariff.luggageFeePerItemInr);

  const totalEstimatedFareInr = roundCurrency(
    baseFareInr + distanceFareInr + nightSurchargeInr + luggageFeeInr,
  );

  let comparison: AutoFareResult['comparison'] = null;
  if (input.quotedFareInr !== undefined) {
    const quotedFareInr = roundCurrency(input.quotedFareInr);
    const differenceInr = roundCurrency(quotedFareInr - totalEstimatedFareInr);
    const overchargePercentage =
      differenceInr > 0 && totalEstimatedFareInr > 0
        ? roundCurrency((differenceInr / totalEstimatedFareInr) * 100)
        : 0;

    comparison = {
      quotedFareInr,
      differenceInr,
      overchargePercentage,
      isOvercharged: differenceInr > 0,
    };
  }

  return {
    distanceKm: normalizedDistanceKm,
    baseFareInr,
    additionalDistanceKm,
    distanceFareInr,
    nightSurchargeInr,
    luggageFeeInr,
    totalEstimatedFareInr,
    comparison,
    currency: tariff.currency,
    isNight,
    luggageItems,
    tariff: {
      effectiveFrom: tariff.effectiveFrom,
      source: tariff.source,
      nightWindow: `${tariff.nightHours.start} – ${tariff.nightHours.end}`,
    },
    disclaimer: tariff.disclaimer,
  };
}
