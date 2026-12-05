import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import {
  DistrictCourtInterchangeSchema,
  REQUIRED_INTERCHANGE_STEP_TYPES,
} from '../schemas/interchange.schema';

const INTERCHANGE_JSON_PATH = path.resolve(__dirname, '../../../shared/data/interchange.json');

describe('District Court interchange dataset validation', () => {
  it('validates shared/data/interchange.json against strict Zod schema', () => {
    const raw = JSON.parse(fs.readFileSync(INTERCHANGE_JSON_PATH, 'utf-8'));
    const parsed = DistrictCourtInterchangeSchema.safeParse(raw);

    expect(parsed.success).toBe(true);
    if (!parsed.success) {
      throw parsed.error;
    }

    const data = parsed.data;
    expect(data.id).toBe('district-court');
    expect(data.stationCode).toBe('PMR-23');
    expect(data.fromLine).toBe('pink');
    expect(data.toLines).toEqual(['purple', 'aqua']);
    expect(data.bridgeDistanceMeters).toBe(150);
    expect(data.requiresPaidAreaExit).toBe(true);
    expect(data.requiresSecurityReentry).toBe(true);
    expect(data.isLiveTelemetry).toBe(false);

    // Covers all 5 required step types
    const stepTypes = data.steps.map((s) => s.type);
    for (const requiredType of REQUIRED_INTERCHANGE_STEP_TYPES) {
      expect(stepTypes).toContain(requiredType);
    }

    // Explicitly flags unverified gate/lift/platform details instead of fabricating them
    expect(data.unverifiedItems.length).toBeGreaterThan(0);
    expect(data.steps.some((step) => step.accessibility.status === 'unverified')).toBe(true);
    expect(
      data.connectingLines.every((conn) => conn.platformDetailsStatus === 'unverified'),
    ).toBe(true);
  });

  it('rejects tampered payloads missing required steps, live telemetry flag, or unverified disclosures', () => {
    const raw = JSON.parse(fs.readFileSync(INTERCHANGE_JSON_PATH, 'utf-8'));

    expect(
      DistrictCourtInterchangeSchema.safeParse({ ...raw, isLiveTelemetry: true }).success,
    ).toBe(false);

    expect(
      DistrictCourtInterchangeSchema.safeParse({ ...raw, unverifiedItems: [] }).success,
    ).toBe(false);

    expect(
      DistrictCourtInterchangeSchema.safeParse({
        ...raw,
        steps: raw.steps.slice(0, 4),
      }).success,
    ).toBe(false);

    expect(
      DistrictCourtInterchangeSchema.safeParse({
        ...raw,
        steps: raw.steps.map((step: Record<string, unknown>, index: number) =>
          index === 1 ? { ...step, order: 99 } : step,
        ),
      }).success,
    ).toBe(false);
  });
});

describe('GET /api/interchange/district-court', () => {
  const app = createApp();

  it('returns 200 OK with structured multilingual steps, ticketing, and Purple/Aqua connectivity', async () => {
    const response = await request(app).get('/api/interchange/district-court');

    expect(response.status).toBe(200);
    expect(response.body.id).toBe('district-court');
    expect(response.body.stationId).toBe('pmr-23');
    expect(response.body.bridgeDistanceMeters).toBe(150);
    expect(response.body.requiresPaidAreaExit).toBe(true);
    expect(response.body.requiresSecurityReentry).toBe(true);
    expect(response.body.ticketing.separateTicketRequired).toBe(true);
    expect(response.body.ticketing.paidAreaContinuous).toBe(false);
    expect(response.body.ticketing.qrRule).toEqual({
      en: expect.any(String),
      mr: expect.any(String),
      hi: expect.any(String),
    });
    expect(response.body.ticketing.ncmcRule).toEqual({
      en: expect.any(String),
      mr: expect.any(String),
      hi: expect.any(String),
    });
    expect(response.body.steps).toHaveLength(5);
    expect(response.body.connectingLines.map((c: { line: string }) => c.line)).toEqual([
      'purple',
      'aqua',
    ]);
    expect(response.body.unverifiedItems.length).toBeGreaterThan(0);
  });

  it('supports ?line=purple and ?line=aqua filtering', async () => {
    const purpleRes = await request(app).get('/api/interchange/district-court?line=purple');
    expect(purpleRes.status).toBe(200);
    expect(purpleRes.body.selectedTargetLine).toBe('purple');
    expect(purpleRes.body.connectingLines).toHaveLength(1);
    expect(purpleRes.body.connectingLines[0].line).toBe('purple');
    expect(purpleRes.body.steps).toHaveLength(5);

    const aquaRes = await request(app).get('/api/interchange/district-court?line=aqua');
    expect(aquaRes.status).toBe(200);
    expect(aquaRes.body.selectedTargetLine).toBe('aqua');
    expect(aquaRes.body.connectingLines).toHaveLength(1);
    expect(aquaRes.body.connectingLines[0].line).toBe('aqua');
  });

  it('returns 400 for invalid ?line= query parameter', async () => {
    const response = await request(app).get('/api/interchange/district-court?line=red');

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Invalid query parameters');
  });
});
