import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { calculateAutoFare, loadTariffConfig } from '../services/fareCalculator';

describe('fareCalculator service', () => {
  const tariff = loadTariffConfig();

  it('charges base fare for distances <= 1.5 km (boundary check)', () => {
    const atOneKm = calculateAutoFare({ distanceKm: 1.0 }, tariff);
    expect(atOneKm.baseFareInr).toBe(30);
    expect(atOneKm.distanceFareInr).toBe(0);
    expect(atOneKm.totalEstimatedFareInr).toBe(30);

    const atBoundary = calculateAutoFare({ distanceKm: 1.5 }, tariff);
    expect(atBoundary.additionalDistanceKm).toBe(0);
    expect(atBoundary.totalEstimatedFareInr).toBe(30);
  });

  it('calculates decimal distances > 1.5 km accurately', () => {
    const result = calculateAutoFare({ distanceKm: 3.25 }, tariff);
    // 1.5 km base (30) + 1.75 km * 20 (35) = 65
    expect(result.additionalDistanceKm).toBe(1.75);
    expect(result.distanceFareInr).toBe(35);
    expect(result.totalEstimatedFareInr).toBe(65);
  });

  it('applies 25% night surcharge and luggage fee accurately', () => {
    const result = calculateAutoFare(
      {
        distanceKm: 2.5,
        isNight: true,
        luggageItems: 2,
        quotedFareInr: 100,
      },
      tariff,
    );
    // Base 30 + (1.0 * 20) = 50; 25% night = 12.5; 2 luggage * 3 = 6; total = 68.5
    expect(result.nightSurchargeInr).toBe(12.5);
    expect(result.luggageFeeInr).toBe(6);
    expect(result.totalEstimatedFareInr).toBe(68.5);
    expect(result.comparison).toEqual({
      quotedFareInr: 100,
      differenceInr: 31.5,
      overchargePercentage: 45.99,
      isOvercharged: true,
    });
  });

  it('rejects zero, negative, or unrealistic inputs', () => {
    expect(() => calculateAutoFare({ distanceKm: 0 }, tariff)).toThrow();
    expect(() => calculateAutoFare({ distanceKm: -2 }, tariff)).toThrow();
    expect(() => calculateAutoFare({ distanceKm: 500 }, tariff)).toThrow();
    expect(() => calculateAutoFare({ distanceKm: 2, quotedFareInr: -10 }, tariff)).toThrow();
  });
});

describe('Fare API routes', () => {
  it('GET /api/fare/tariff returns configurable Pune RTA tariff', async () => {
    const app = createApp();
    const response = await request(app).get('/api/fare/tariff');

    expect(response.status).toBe(200);
    expect(response.body.baseFareInr).toBe(30);
    expect(response.body.effectiveFrom).toBe('2026-09-01');
  });

  it('POST /api/fare/calculate returns itemized breakdown and disclaimer', async () => {
    const app = createApp();
    const response = await request(app)
      .post('/api/fare/calculate')
      .send({
        distanceKm: 4,
        quotedFareInr: 120,
        isNight: false,
        luggageItems: 1,
      });

    expect(response.status).toBe(200);
    // 30 + (2.5 * 20) + 3 = 83
    expect(response.body.totalEstimatedFareInr).toBe(83);
    expect(response.body.comparison.isOvercharged).toBe(true);
    expect(response.body.comparison.differenceInr).toBe(37);
    expect(response.body.disclaimer).toContain('Pune RTA');
  });

  it('POST /api/fare/calculate returns 400 Bad Request on invalid input', async () => {
    const app = createApp();
    const response = await request(app)
      .post('/api/fare/calculate')
      .send({ distanceKm: -3 });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Invalid fare calculation input');
  });
});
