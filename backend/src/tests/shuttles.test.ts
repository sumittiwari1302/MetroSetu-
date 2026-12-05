import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { loadShuttleDataset, matchShuttles } from '../services/shuttleMatcher';

describe('shuttleMatcher service', () => {
  it('loads all 6 verified PMPML feeder routes (41 and 52-56)', () => {
    const routes = loadShuttleDataset();
    const routeNumbers = routes.map((r) => r.routeNumber);
    expect(routeNumbers).toEqual(['41', '52', '53', '54', '55', '56']);
    for (const route of routes) {
      expect(route.dataType).toBe('verified_static');
      expect(route.liveEtaStatus).toBe('unavailable');
    }
  });

  it('matches exact and partial case-insensitive destinations', () => {
    const dangeMatch = matchShuttles({ destination: 'dange chowk' });
    expect(dangeMatch.routes.map((r) => r.routeNumber)).toEqual(['52', '56']);

    const saudagarMatch = matchShuttles({ destination: 'Pimple Saudagar' });
    expect(saudagarMatch.routes.map((r) => r.routeNumber)).toEqual(['53', '54']);
  });

  it('filters by metro station and combined station + destination', () => {
    const tcsMatch = matchShuttles({ station: 'TCS Maan' });
    expect(tcsMatch.routes.map((r) => r.routeNumber)).toEqual(['41']);

    const combined = matchShuttles({
      station: 'Wakad Chowk',
      destination: 'Akurdi',
    });
    expect(combined.routes.map((r) => r.routeNumber)).toEqual(['56']);
  });

  it('returns empty matches cleanly when no route exists', () => {
    const none = matchShuttles({ destination: 'Swargate' });
    expect(none.routes).toEqual([]);
    expect(none.total).toBe(0);
    expect(none.liveTimingAvailable).toBe(false);
  });
});

describe('GET /api/shuttles', () => {
  it('returns all verified routes when no query filters are provided', async () => {
    const app = createApp();
    const response = await request(app).get('/api/shuttles');

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(6);
    expect(response.body.dataType).toBe('verified_static');
    expect(response.body.liveTimingAvailable).toBe(false);
  });

  it('filters by destination and station query params', async () => {
    const app = createApp();
    const response = await request(app)
      .get('/api/shuttles')
      .query({ station: 'Wakad Chowk', destination: 'Mamurdi' });

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.routes[0].routeNumber).toBe('55');
  });

  it('returns 200 with empty array for unmatched queries', async () => {
    const app = createApp();
    const response = await request(app)
      .get('/api/shuttles')
      .query({ destination: 'Katraj' });

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(0);
    expect(response.body.routes).toEqual([]);
  });
});
