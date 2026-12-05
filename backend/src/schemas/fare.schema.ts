import { z } from 'zod';
import {
  MAX_LUGGAGE_ITEMS,
  MAX_QUOTED_FARE_INR,
  MAX_TRIP_DISTANCE_KM,
} from '../services/fareCalculator';

export const NightHoursWindowSchema = z
  .object({
    start: z.string().regex(/^\d{2}:\d{2}$/, 'start must be in HH:MM format'),
    end: z.string().regex(/^\d{2}:\d{2}$/, 'end must be in HH:MM format'),
  })
  .strict();

export const PuneRtaTariffSchema = z
  .object({
    currency: z.literal('INR'),
    baseFareInr: z.number().finite().nonnegative(),
    baseDistanceKm: z.number().finite().positive(),
    perKmRateInr: z.number().finite().nonnegative(),
    nightSurchargePercent: z.number().finite().nonnegative().max(200),
    nightHours: NightHoursWindowSchema,
    luggageFeePerItemInr: z.number().finite().nonnegative(),
    effectiveFrom: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'effectiveFrom must be in YYYY-MM-DD format'),
    source: z.string().min(1),
    disclaimer: z.string().min(1),
  })
  .strict();

export type PuneRtaTariffConfig = z.infer<typeof PuneRtaTariffSchema>;

export const FareCalculateRequestSchema = z.object({
  distanceKm: z
    .number({
      required_error: 'distanceKm is required',
      invalid_type_error: 'distanceKm must be a number',
    })
    .finite('distanceKm must be a finite number')
    .positive('distanceKm must be greater than 0 km')
    .max(
      MAX_TRIP_DISTANCE_KM,
      `distanceKm cannot exceed ${MAX_TRIP_DISTANCE_KM} km for an auto-rickshaw trip`,
    ),
  quotedFareInr: z
    .number({
      invalid_type_error: 'quotedFareInr must be a number',
    })
    .finite('quotedFareInr must be a finite number')
    .positive('quotedFareInr must be greater than ₹0')
    .max(
      MAX_QUOTED_FARE_INR,
      `quotedFareInr cannot exceed ₹${MAX_QUOTED_FARE_INR}`,
    )
    .optional(),
  isNightTariff: z
    .boolean({
      invalid_type_error: 'isNightTariff must be a boolean',
    })
    .optional()
    .default(false),
  luggageCount: z
    .number({
      invalid_type_error: 'luggageCount must be a number',
    })
    .int('luggageCount must be a whole number')
    .min(0, 'luggageCount cannot be negative')
    .max(
      MAX_LUGGAGE_ITEMS,
      `luggageCount cannot exceed ${MAX_LUGGAGE_ITEMS} items`,
    )
    .optional()
    .default(0),
});

export type FareCalculateRequest = z.infer<typeof FareCalculateRequestSchema>;
