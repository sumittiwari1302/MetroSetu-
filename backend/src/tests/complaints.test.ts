import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { buildComplaintDraft } from '../services/complaintBuilder';

describe('complaintBuilder service', () => {
  it('generates an English RTO draft with confirmed vehicle plate', () => {
    const draft = buildComplaintDraft({
      category: 'auto_fare',
      language: 'en',
      quotedFareInr: 120,
      estimatedFareInr: 70,
      distanceKm: 3.5,
      vehiclePlate: 'MH 12 AB 1234',
      incidentLocation: 'Wakad Chowk Metro Exit',
      incidentTimestamp: '2026-12-05T10:30:00+05:30',
    });

    expect(draft.language).toBe('en');
    expect(draft.authority).toContain('RTO');
    expect(draft.body).toContain('Trip Distance: 3.5 km');
    expect(draft.body).toContain('Official Estimated Fare: ₹70');
    expect(draft.body).toContain('Quoted Fare: ₹120');
    expect(draft.body).toContain('Overcharge Difference: ₹50');
    expect(draft.body).toContain('Confirmed Vehicle Number: MH 12 AB 1234');
    expect(draft.body).toContain('Location: Wakad Chowk Metro Exit');
  });

  it('generates a Marathi RTO draft without placeholder junk when plate is omitted', () => {
    const draft = buildComplaintDraft({
      category: 'auto_fare',
      language: 'mr',
      quotedFareInr: 120,
      estimatedFareInr: 70,
      distanceKm: 3.5,
      incidentTimestamp: '2026-12-05T10:30:00+05:30',
    });

    expect(draft.language).toBe('mr');
    expect(draft.body).toContain('अधिकृत अंदाजित भाडे: ₹70');
    expect(draft.body).toContain('चालकाने मागितलेले भाडे: ₹120');
    expect(draft.body).toContain('अतिरिक्त आकारणी: ₹50');
    expect(draft.body).not.toContain('ऑटो क्रमांक');
    expect(draft.body).not.toContain('N/A');
    expect(draft.body).not.toContain('undefined');
  });

  it('generates a PMPML shuttle draft when category is shuttle_service', () => {
    const draft = buildComplaintDraft({
      category: 'shuttle_service',
      language: 'en',
      routeNumber: '52',
      incidentLocation: 'Wakad Chowk Metro Station',
      notes: 'Feeder bus bay signage unclear.',
      incidentTimestamp: '2026-12-05T11:00:00+05:30',
    });

    expect(draft.authority).toContain('PMPML');
    expect(draft.body).toContain('Route Number: 52');
    expect(draft.body).toContain('Feeder bus bay signage unclear.');
  });
});

describe('POST /api/complaints/draft', () => {
  it('returns 200 OK with generated complaint draft', async () => {
    const app = createApp();
    const response = await request(app).post('/api/complaints/draft').send({
      category: 'auto_fare',
      language: 'en',
      quotedFareInr: 120,
      estimatedFareInr: 70,
      distanceKm: 3.5,
    });

    expect(response.status).toBe(200);
    expect(response.body.language).toBe('en');
    expect(response.body.body).toContain('₹70');
    expect(response.body.body).toContain('₹120');
  });

  it('returns 400 when auto_fare request is missing fare fields', async () => {
    const app = createApp();
    const response = await request(app).post('/api/complaints/draft').send({
      category: 'auto_fare',
      language: 'mr',
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Invalid complaint draft input');
  });
});
