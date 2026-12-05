import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { PuneRtaTariffSchema } from '../schemas/fare.schema';
import {
  calculateAutoFare,
  FareValidationError,
  PuneRtaTariff,
} from '../services/fareCalculator';
import { loadTariffConfig } from '../routes/fare';

const TARIFF_JSON_PATH = path.resolve(__dirname, '../../../shared/data/tariff.json');

function readTariffFixture(): PuneRtaTariff {
  const raw = JSON.parse(fs.readFileSync(TARIFF_JSON_PATH, 'utf-8'));
  return PuneRtaTariffSchema.parse(raw);
}

describe('Pune RTA tariff configuration (shared/data/tariff.json)', () => {
  it('validates against strict Zod schema with Sept 1, 2026 Pune RTA defaults', () => {
    const tariff = readTariffFixture();

    expect(tariff.currency).toBe('INR');
    expect(tariff.baseFareInr).toBe(30);
    expect(tariff.baseDistanceKm).toBe(1.5);
    expect(tariff.perKmRateInr).toBe(20);
    expect(tariff.nightSurchargePercent).toBe(25);
    expect(tariff.nightHours).toEqual({ start: '00:00', end: '05:00' });
    expect(tariff.luggageFeePerItemInr).toBe(3);
    expect(tariff.effectiveFrom).toBe('2026-09-01');
    expect(tariff.source).toContain('Pune');
    expect(tariff.disclaimer.toLowerCase()).toContain('estimate');
    expect(tariff.disclaimer).toContain('Pune RTA');
  });

  it('rejects tampered or incomplete tariff config', () => {
    const tariff = readTariffFixture();

    expect(
      PuneRtaTariffSchema.safeParse({ ...tariff, baseFareInr: -10 }).success,
    ).toBe(false);
    expect(
      PuneRtaTariffSchema.safeParse({ ...tariff, baseDistanceKm: 0 }).success,
    ).toBe(false);
    expect(
      PuneRtaTariffSchema.safeParse({ ...tariff, unexpectedField: true }).success,
    ).toBe(false);
  });
});

describe('calculateAutoFare pure service', () => {
  const tariff = readTariffFixture();

  it('applies ₹30 minimum base fare for distances <= 1.5 km (including exact 1.5 km boundary)', () => {
    const shortTrip = calculateAutoFare({ distanceKm: 0.6 }, tariff);
    expect(shortTrip.breakdown).toEqual({
      baseFareInr: 30,
      baseDistanceKm: 1.5,
      additionalDistanceKm: 0,
      additionalDistanceFareInr: 0,
      nightSurchargeInr: 0,
      luggageFeeInr: 0,
      totalEstimatedFareInr: 30,
    });
    expect(shortTrip.comparison).toBeNull();
    expect(shortTrip.isDeterministic).toBe(true);

    const boundaryTrip = calculateAutoFare({ distanceKm: 1.5 }, tariff);
    expect(boundaryTrip.breakdown).toEqual({
      baseFareInr: 30,
      baseDistanceKm: 1.5,
      additionalDistanceKm: 0,
      additionalDistanceFareInr: 0,
      nightSurchargeInr: 0,
      luggageFeeInr: 0,
      totalEstimatedFareInr: 30,
    });
  });

  it('computes accurate per-km fare for decimal distances > 1.5 km without floating-point drift', () => {
    const justAbove = calculateAutoFare({ distanceKm: 1.6 }, tariff);
    expect(justAbove.breakdown.additionalDistanceKm).toBe(0.1);
    expect(justAbove.breakdown.additionalDistanceFareInr).toBe(2);
    expect(justAbove.breakdown.totalEstimatedFareInr).toBe(32);

    // 2.3 - 1.5 in IEEE-754 is 0.7999999999999998; ensure exact rounding to ₹16 + ₹30 = ₹46
    const decimalTrip = calculateAutoFare({ distanceKm: 2.3 }, tariff);
    expect(decimalTrip.breakdown.additionalDistanceKm).toBe(0.8);
    expect(decimalTrip.breakdown.additionalDistanceFareInr).toBe(16);
    expect(decimalTrip.breakdown.totalEstimatedFareInr).toBe(46);

    const quarterKmTrip = calculateAutoFare({ distanceKm: 3.75 }, tariff);
    expect(quarterKmTrip.breakdown.additionalDistanceKm).toBe(2.25);
    expect(quarterKmTrip.breakdown.additionalDistanceFareInr).toBe(45);
    expect(quarterKmTrip.breakdown.totalEstimatedFareInr).toBe(75);
  });

  it('applies 25% night surcharge on meter fare (base + additional distance)', () => {
    const nightMinTrip = calculateAutoFare(
      { distanceKm: 1.5, isNightTariff: true },
      tariff,
    );
    expect(nightMinTrip.breakdown).toEqual({
      baseFareInr: 30,
      baseDistanceKm: 1.5,
      additionalDistanceKm: 0,
      additionalDistanceFareInr: 0,
      nightSurchargeInr: 7.5,
      luggageFeeInr: 0,
      totalEstimatedFareInr: 37.5,
    });

    const nightLongTrip = calculateAutoFare(
      { distanceKm: 4.5, isNightTariff: true },
      tariff,
    );
    expect(nightLongTrip.breakdown.baseFareInr).toBe(30);
    expect(nightLongTrip.breakdown.additionalDistanceFareInr).toBe(60);
    expect(nightLongTrip.breakdown.nightSurchargeInr).toBe(22.5);
    expect(nightLongTrip.breakdown.totalEstimatedFareInr).toBe(112.5);
  });

  it('adds ₹3 per large luggage item without compounding night surcharge onto luggage', () => {
    const dayWithLuggage = calculateAutoFare(
      { distanceKm: 2.5, luggageCount: 3 },
      tariff,
    );
    expect(dayWithLuggage.breakdown).toEqual({
      baseFareInr: 30,
      baseDistanceKm: 1.5,
      additionalDistanceKm: 1,
      additionalDistanceFareInr: 20,
      nightSurchargeInr: 0,
      luggageFeeInr: 9,
      totalEstimatedFareInr: 59,
    });

    const nightWithLuggage = calculateAutoFare(
      { distanceKm: 5, isNightTariff: true, luggageCount: 2 },
      tariff,
    );
    expect(nightWithLuggage.breakdown).toEqual({
      baseFareInr: 30,
      baseDistanceKm: 1.5,
      additionalDistanceKm: 3.5,
      additionalDistanceFareInr: 70,
      nightSurchargeInr: 25,
      luggageFeeInr: 6,
      totalEstimatedFareInr: 131,
    });
  });

  it('computes quoted fare difference and overcharge percentage for overcharged, fair, and below-estimate quotes', () => {
    const overcharged = calculateAutoFare(
      { distanceKm: 3.5, quotedFareInr: 105 },
      tariff,
    );
    expect(overcharged.breakdown.totalEstimatedFareInr).toBe(70);
    expect(overcharged.comparison).toEqual({
      quotedFareInr: 105,
      differenceInr: 35,
      overchargeAmountInr: 35,
      overchargePercentage: 50,
      isOvercharged: true,
      status: 'overcharged',
    });

    const fair = calculateAutoFare(
      { distanceKm: 3.5, quotedFareInr: 70 },
      tariff,
    );
    expect(fair.comparison).toEqual({
      quotedFareInr: 70,
      differenceInr: 0,
      overchargeAmountInr: 0,
      overchargePercentage: 0,
      isOvercharged: false,
      status: 'fair',
    });

    const belowEstimate = calculateAutoFare(
      { distanceKm: 3.5, quotedFareInr: 60 },
      tariff,
    );
    expect(belowEstimate.comparison).toEqual({
      quotedFareInr: 60,
      differenceInr: -10,
      overchargeAmountInr: 0,
      overchargePercentage: 0,
      isOvercharged: false,
      status: 'below_estimate',
    });
  });

  it('derives results dynamically from any custom tariff config', () => {
    const customTariff: PuneRtaTariff = {
      ...tariff,
      baseFareInr: 35,
      baseDistanceKm: 2,
      perKmRateInr: 22,
      nightSurchargePercent: 30,
      luggageFeePerItemInr: 5,
    };

    const result = calculateAutoFare(
      { distanceKm: 4, isNightTariff: true, luggageCount: 2, quotedFareInr: 150 },
      customTariff,
    );

    // Base ₹35 + (2 km * ₹22 = ₹44) = ₹79 meter; 30% night = ₹23.70; 2 luggage = ₹10 => ₹112.70
    expect(result.breakdown).toEqual({
      baseFareInr: 35,
      baseDistanceKm: 2,
      additionalDistanceKm: 2,
      additionalDistanceFareInr: 44,
      nightSurchargeInr: 23.7,
      luggageFeeInr: 10,
      totalEstimatedFareInr: 112.7,
    });
    expect(result.comparison?.differenceInr).toBe(37.3);
    expect(result.comparison?.overchargePercentage).toBe(33.1);
  });

  it('rejects zero, negative, non-finite, and unrealistic inputs', () => {
    expect(() => calculateAutoFare({ distanceKm: 0 }, tariff)).toThrow(
      FareValidationError,
    );
    expect(() => calculateAutoFare({ distanceKm: -1.5 }, tariff)).toThrow(
      FareValidationError,
    );
    expect(() => calculateAutoFare({ distanceKm: Number.NaN }, tariff)).toThrow(
      FareValidationError,
    );
    expect(() =>
      calculateAutoFare({ distanceKm: Number.POSITIVE_INFINITY }, tariff),
    ).toThrow(FareValidationError);
    expect(() => calculateAutoFare({ distanceKm: 250 }, tariff)).toThrow(
      FareValidationError,
    );
    expect(() =>
      calculateAutoFare({ distanceKm: 3, quotedFareInr: 0 }, tariff),
    ).toThrow(FareValidationError);
    expect(() =>
      calculateAutoFare({ distanceKm: 3, quotedFareInr: -40 }, tariff),
    ).toThrow(FareValidationError);
    expect(() =>
      calculateAutoFare({ distanceKm: 3, quotedFareInr: 15000 }, tariff),
    ).toThrow(FareValidationError);
    expect(() =>
      calculateAutoFare({ distanceKm: 3, luggageCount: -1 }, tariff),
    ).toThrow(FareValidationError);
    expect(() =>
      calculateAutoFare({ distanceKm: 3, luggageCount: 1.5 }, tariff),
    ).toThrow(FareValidationError);
    expect(() =>
      calculateAutoFare({ distanceKm: 3, luggageCount: 25 }, tariff),
    ).toThrow(FareValidationError);
  });
});

describe('Fare API endpoints', () => {
  const app = createApp();

  describe('GET /api/fare/tariff', () => {
    it('returns 200 OK with configurable Pune RTA tariff parameters and metadata', async () => {
      const expected = loadTariffConfig(true);
      const response = await request(app).get('/api/fare/tariff');

      expect(response.status).toBe(200);
      expect(response.body).toEqual(expected);
      expect(response.body.baseFareInr).toBe(30);
      expect(response.body.baseDistanceKm).toBe(1.5);
      expect(response.body.perKmRateInr).toBe(20);
      expect(response.body.nightSurchargePercent).toBe(25);
      expect(response.body.luggageFeePerItemInr).toBe(3);
      expect(response.body.effectiveFrom).toBe('2026-09-01');
      expect(response.body.source).toBeTruthy();
      expect(response.body.disclaimer).toContain('Pune RTA');
    });
  });

  describe('POST /api/fare/calculate', () => {
    it('returns exact itemized breakdown, overcharge comparison, and disclaimer', async () => {
      const response = await request(app).post('/api/fare/calculate').send({
        distanceKm: 4.5,
        quotedFareInr: 150,
        isNightTariff: true,
        luggageCount: 2,
      });

      expect(response.status).toBe(200);
      expect(response.body.currency).toBe('INR');
      expect(response.body.isDeterministic).toBe(true);
      expect(response.body.breakdown).toEqual({
        baseFareInr: 30,
        baseDistanceKm: 1.5,
        additionalDistanceKm: 3,
        additionalDistanceFareInr: 60,
        nightSurchargeInr: 22.5,
        luggageFeeInr: 6,
        totalEstimatedFareInr: 118.5,
      });
      expect(response.body.comparison).toEqual({
        quotedFareInr: 150,
        differenceInr: 31.5,
        overchargeAmountInr: 31.5,
        overchargePercentage: 26.58,
        isOvercharged: true,
        status: 'overcharged',
      });
      expect(response.body.tariff.effectiveFrom).toBe('2026-09-01');
      expect(response.body.disclaimer).toContain('estimate');
      expect(response.body.disclaimer).toContain('Pune RTA');
    });

    it('handles <= 1.5 km boundary and optional flags omitted', async () => {
      const response = await request(app).post('/api/fare/calculate').send({
        distanceKm: 1.5,
      });

      expect(response.status).toBe(200);
      expect(response.body.input).toEqual({
        distanceKm: 1.5,
        quotedFareInr: null,
        isNightTariff: false,
        luggageCount: 0,
      });
      expect(response.body.breakdown.totalEstimatedFareInr).toBe(30);
      expect(response.body.comparison).toBeNull();
    });

    it('returns 400 Bad Request with clear validation messages for invalid inputs', async () => {
      const invalidPayloads = [
        {},
        { distanceKm: 0, quotedFareInr: 50 },
        { distanceKm: -3, quotedFareInr: 50 },
        { distanceKm: 250, quotedFareInr: 500 },
        { distanceKm: '3.5', quotedFareInr: 80 },
        { distanceKm: 3.5, quotedFareInr: 0 },
        { distanceKm: 3.5, quotedFareInr: -20 },
        { distanceKm: 3.5, quotedFareInr: 25000 },
        { distanceKm: 3.5, luggageCount: -1 },
        { distanceKm: 3.5, luggageCount: 1.5 },
        { distanceKm: 3.5, luggageCount: 25 },
        { distanceKm: 3.5, isNightTariff: 'yes' },
      ];

      for (const payload of invalidPayloads) {
        const response = await request(app)
          .post('/api/fare/calculate')
          .send(payload);

        expect(response.status).toBe(400);
        expect(typeof response.body.error).toBe('string');
        expect(response.body.error.length).toBeGreaterThan(0);
        expect(Array.isArray(response.body.messages)).toBe(true);
        expect(response.body.messages.length).toBeGreaterThan(0);
        expect(response.body.details).toBeDefined();
      }
    });
  });
});
