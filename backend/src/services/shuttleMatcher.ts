import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

export const ShuttleRouteRecordSchema = z.object({
  id: z.string().min(1),
  routeNumber: z.string().min(1),
  metroStation: z.string().min(1),
  origin: z.string().min(1),
  destination: z.string().min(1),
  viaStops: z.array(z.string().min(1)).min(1),
  boardingPoint: z.string().min(1),
  fareNote: z.string().min(1),
  liveEtaStatus: z.literal('unavailable'),
  dataType: z.literal('verified_static'),
});

export const ShuttleDatasetSchema = z.array(ShuttleRouteRecordSchema).min(1);

export type ShuttleRouteRecord = z.infer<typeof ShuttleRouteRecordSchema>;

export interface ShuttleMatchQuery {
  destination?: string;
  station?: string;
}

export interface ShuttleMatchResult {
  routes: ShuttleRouteRecord[];
  total: number;
  filters: {
    destination: string | null;
    station: string | null;
  };
  dataType: 'verified_static';
  liveTimingAvailable: false;
}

function resolveShuttlesJsonPath(): string {
  const candidates = [
    path.resolve(__dirname, '../../../shared/data/shuttles.json'),
    path.resolve(process.cwd(), '../shared/data/shuttles.json'),
    path.resolve(process.cwd(), 'shared/data/shuttles.json'),
  ];

  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error('Verified shuttle dataset (shared/data/shuttles.json) not found');
  }
  return found;
}

let cachedDataset: ShuttleRouteRecord[] | null = null;

/**
 * Loads and schema-validates the verified static PMPML shuttle dataset.
 */
export function loadShuttleDataset(): ShuttleRouteRecord[] {
  if (cachedDataset) {
    return cachedDataset;
  }
  const raw = fs.readFileSync(resolveShuttlesJsonPath(), 'utf-8');
  const parsed = JSON.parse(raw) as unknown;
  cachedDataset = ShuttleDatasetSchema.parse(parsed);
  return cachedDataset;
}

function normalizeQuery(value?: string): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.toLowerCase() : null;
}

function matchesDestination(route: ShuttleRouteRecord, query: string): boolean {
  const searchable = [
    route.routeNumber,
    route.destination,
    route.origin,
    ...route.viaStops,
  ];
  return searchable.some((field) => field.toLowerCase().includes(query));
}

function matchesStation(route: ShuttleRouteRecord, query: string): boolean {
  return (
    route.metroStation.toLowerCase().includes(query) ||
    route.origin.toLowerCase().includes(query)
  );
}

/**
 * Deterministically filters verified PMPML shuttle routes by station and/or destination.
 */
export function matchShuttles(
  query: ShuttleMatchQuery,
  dataset: ShuttleRouteRecord[] = loadShuttleDataset(),
): ShuttleMatchResult {
  const destinationQuery = normalizeQuery(query.destination);
  const stationQuery = normalizeQuery(query.station);

  const routes = dataset.filter((route) => {
    if (stationQuery && !matchesStation(route, stationQuery)) {
      return false;
    }
    if (destinationQuery && !matchesDestination(route, destinationQuery)) {
      return false;
    }
    return true;
  });

  return {
    routes,
    total: routes.length,
    filters: {
      destination: destinationQuery,
      station: stationQuery,
    },
    dataType: 'verified_static',
    liveTimingAvailable: false,
  };
}
