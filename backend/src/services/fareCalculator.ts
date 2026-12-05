import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

export const TariffConfigSchema = z.object({
  baseFareInr: z.number().positive(),
  baseDistanceKm: z.number().positive(),
  perKmRateInr: z.number().positive(),
  nightSurchargeRate: z.number().min(0).max(1),
  nightWindow: z.string().min(1),
  luggageFeePerItemInr: z.number().min(0),
  effectiveFrom: z.string().min(1),
  source: z.string().min(1),
  disclaimer: z.string().min(1),
});

export type TariffConfig = z.infer<typeof TariffConfigSchema>;

export const FareCalculateInputSchema = z.object({
  distanceKm: z
    .number({ invalid_type_error: 'Distance must be a number' })
    .positive('Distance must be greater than 0 km')
    .max(200, 'Distance cannot exceed 200 km for a local auto trip'),
  quotedFareInr: z
    .number({ invalid_type_error: 'Quoted fare must be a number' })
    .min(0, 'Quoted fare cannot be negative')
    .max(50000, 'Quoted fare exceeds realistic local trip bounds')
    .optional(),
  isNight: z.boolean().optional().default(false),
  luggageItems: z
    .number({ invalid_type_error: 'Luggage items must be a number' })
    .int('Luggage items must be a whole number')
    .min(0, 'Luggage items cannot be negative')
    .max(20, 'Luggage items cannot exceed 20')
    .optional()
    .default(0),
});

export type FareCalculateInput = z.input<typeof FareCalculateInputSchema>;

export interface FareComparison {
  quotedFareInr: number;
  differenceInr: number;
  overchargePercentage: number;
  isOvercharged: boolean;
}

export interface AutoFareResult {
  distanceKm: number;
  baseFareInr: number;
  additionalDistanceKm: number;
  distanceFareInr: number;
  nightSurchargeInr: number;
  luggageFeeInr: number;
  totalEstimatedFareInr: number;
  comparison: FareComparison | null;
  currency: 'INR';
  isNight: boolean;
  luggageItems: number;
  tariff: {
    effectiveFrom: string;
    source: string;
    nightWindow: string;
  };
  disclaimer: string;
}

function roundToTwo(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function resolveTariffJsonPath(): string {
  const candidates = [
    path.resolve(__dirname, '../../../shared/data/tariff.json'),
    path.resolve(process.cwd(), '../shared/data/tariff.json'),
    path.resolve(process.cwd(), 'shared/data/tariff.json'),
  ];

  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error('Tariff config (shared/data/tariff.json) not found');
  }
  return found;
}

let cachedTariff: TariffConfig | null = null;

/**
 * Loads and validates the configurable Pune RTA tariff parameters.
 */
export function loadTariffConfig(): TariffConfig {
  if (cachedTariff) {
    return cachedTariff;
  }
  const raw = fs.readFileSync(resolveTariffJsonPath(), 'utf-8');
  const parsed = JSON.parse(raw) as unknown;
  cachedTariff = TariffConfigSchema.parse(parsed);
  return cachedTariff;
}

/**
 * Pure, deterministic Pune auto-rickshaw fare calculator.
 * Reusable on both backend and offline PWA.
 */
export function calculateAutoFare(
  rawInput: FareCalculateInput,
  tariff: TariffConfig = loadTariffConfig(),
): AutoFareResult {
  const input = FareCalculateInputSchema.parse(rawInput);

  const baseFareInr = roundToTwo(tariff.baseFareInr);
  const additionalDistanceKm = roundToTwo(Math.max(0, input.distanceKm - tariff.baseDistanceKm));
  const distanceFareInr = roundToTwo(additionalDistanceKm * tariff.perKmRateInr);
  const meteredSubtotal = roundToTwo(baseFareInr + distanceFareInr);
  const nightSurchargeInr = input.isNight
    ? roundToTwo(meteredSubtotal * tariff.nightSurchargeRate)
    : 0;
  const luggageFeeInr = roundToTwo(input.luggageItems * tariff.luggageFeePerItemInr);
  const totalEstimatedFareInr = roundToTwo(meteredSubtotal + nightSurchargeInr + luggageFeeInr);

  let comparison: FareComparison | null = null;
  if (input.quotedFareInr !== undefined) {
    const differenceInr = roundToTwo(input.quotedFareInr - totalEstimatedFareInr);
    const overchargePercentage =
      totalEstimatedFareInr > 0
        ? roundToTwo((differenceInr / totalEstimatedFareInr) * 100)
        : 0;
    comparison = {
      quotedFareInr: roundToTwo(input.quotedFareInr),
      differenceInr,
      overchargePercentage,
      isOvercharged: differenceInr > 0,
    };
  }

  return {
    distanceKm: roundToTwo(input.distanceKm),
    baseFareInr,
    additionalDistanceKm,
    distanceFareInr,
    nightSurchargeInr,
    luggageFeeInr,
    totalEstimatedFareInr,
    comparison,
    currency: 'INR',
    isNight: input.isNight,
    luggageItems: input.luggageItems,
    tariff: {
      effectiveFrom: tariff.effectiveFrom,
      source: tariff.source,
      nightWindow: tariff.nightWindow,
    },
    disclaimer: tariff.disclaimer,
  };
}
