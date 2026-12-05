import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { StationsDatasetSchema } from '../schemas/station.schema';

const STATIONS_JSON_PATH = path.resolve(__dirname, '../../../shared/data/stations.json');

describe('Pink Line stations dataset validation', () => {
  it('validates shared/data/stations.json against strict Zod schema', () => {
    const raw = JSON.parse(fs.readFileSync(STATIONS_JSON_PATH, 'utf-8'));
    const parsed = StationsDatasetSchema.safeParse(raw);

    expect(parsed.success).toBe(true);
    if (!parsed.success) {
      throw parsed.error;
    }

    expect(parsed.data.line).toBe('pink');
    expect(parsed.data.isLiveTelemetry).toBe(false);
    expect(parsed.data.stations).toHaveLength(23);
    expect(parsed.data.stations[0].names.en).toContain('Maan');
    expect(parsed.data.stations[22].names.en).toContain('District Court');
    expect(parsed.data.stations[22].isInterchange).toBe(true);
  });

  it('rejects invalid station sequence or fabricated live telemetry flag', () => {
    const raw = JSON.parse(fs.readFileSync(STATIONS_JSON_PATH, 'utf-8'));
    const invalidTelemetry = { ...raw, isLiveTelemetry: true };
    expect(StationsDatasetSchema.safeParse(invalidTelemetry).success).toBe(false);

    const brokenSequence = {
      ...raw,
      stations: raw.stations.map((station: Record<string, unknown>, idx: number) =>
        idx === 1 ? { ...station, sequence: 99 } : station
      ),
    };
    expect(StationsDatasetSchema.safeParse(brokenSequence).success).toBe(false);
  });
});

describe('GET /api/stations', () => {
  const app = createApp();

  it('returns all 23 Pink Line stations with multilingual names and metadata', async () => {
    const response = await request(app).get('/api/stations');

    expect(response.status).toBe(200);
    expect(response.body.line).toBe('pink');
    expect(response.body.isLiveTelemetry).toBe(false);
    expect(response.body.totalStations).toBe(23);
    expect(response.body.count).toBe(23);
    expect(response.body.lastVerifiedAt).toBeTruthy();
    expect(response.body.source).toBeTruthy();

    const first = response.body.stations[0];
    expect(first.names).toEqual({
      en: expect.any(String),
      mr: expect.any(String),
      hi: expect.any(String),
    });
  });

  it('filters stations by ?status=skipped', async () => {
    const response = await request(app).get('/api/stations?status=skipped');

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(4);
    expect(response.body.totalStations).toBe(23);
    expect(response.body.stations.every((s: { status: string }) => s.status === 'skipped')).toBe(
      true
    );
    expect(response.body.stations.map((s: { id: string }) => s.id)).toEqual([
      'pmr-15',
      'pmr-16',
      'pmr-20',
      'pmr-22',
    ]);
  });

  it('filters stations by ?status=operational', async () => {
    const response = await request(app).get('/api/stations?status=operational');

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(19);
    expect(
      response.body.stations.every((s: { status: string }) => s.status === 'operational')
    ).toBe(true);
  });

  it('filters stations by ?q= across English, Marathi, Hindi, and station code', async () => {
    const englishRes = await request(app).get('/api/stations?q=wakad');
    expect(englishRes.status).toBe(200);
    expect(englishRes.body.count).toBe(1);
    expect(englishRes.body.stations[0].id).toBe('pmr-09');

    const marathiRes = await request(app).get(
      `/api/stations?q=${encodeURIComponent('बाणेर')}`
    );
    expect(marathiRes.status).toBe(200);
    expect(marathiRes.body.count).toBe(2);

    const codeRes = await request(app).get('/api/stations?q=PMR-23');
    expect(codeRes.status).toBe(200);
    expect(codeRes.body.count).toBe(1);
    expect(codeRes.body.stations[0].isInterchange).toBe(true);
  });

  it('combines ?status= and ?q= filters accurately', async () => {
    const response = await request(app).get('/api/stations?status=skipped&q=shivaji');

    expect(response.status).toBe(200);
    expect(response.body.count).toBe(1);
    expect(response.body.stations[0].id).toBe('pmr-22');
  });

  it('returns 400 for invalid ?status= value', async () => {
    const response = await request(app).get('/api/stations?status=invalid_status');

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Invalid query parameters');
  });
});
