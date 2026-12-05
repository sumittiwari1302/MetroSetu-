import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import {
  PinkLineStation,
  StationsDataset,
  StationsDatasetSchema,
  StationsQuerySchema,
} from '../schemas/station.schema';

const DATASET_CANDIDATE_PATHS = [
  path.resolve(__dirname, '../../../shared/data/stations.json'),
  path.resolve(process.cwd(), '../shared/data/stations.json'),
  path.resolve(process.cwd(), 'shared/data/stations.json'),
];

let cachedDataset: StationsDataset | null = null;

function resolveStationsDatasetPath(): string {
  const found = DATASET_CANDIDATE_PATHS.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error('Could not locate shared/data/stations.json');
  }
  return found;
}

export function loadStationsDataset(forceReload = false): StationsDataset {
  if (cachedDataset && !forceReload) {
    return cachedDataset;
  }

  const rawJson = fs.readFileSync(resolveStationsDatasetPath(), 'utf-8');
  const parsed = StationsDatasetSchema.parse(JSON.parse(rawJson));
  cachedDataset = parsed;
  return parsed;
}

function matchesSearchQuery(station: PinkLineStation, query: string): boolean {
  const normalized = query.toLowerCase();
  return (
    station.id.toLowerCase().includes(normalized) ||
    station.code.toLowerCase().includes(normalized) ||
    station.names.en.toLowerCase().includes(normalized) ||
    station.names.mr.toLowerCase().includes(normalized) ||
    station.names.hi.toLowerCase().includes(normalized)
  );
}

export const stationsRouter = Router();

stationsRouter.get('/stations', (req, res) => {
  const queryResult = StationsQuerySchema.safeParse({
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
  });

  if (!queryResult.success) {
    res.status(400).json({
      error: 'Invalid query parameters',
      details: queryResult.error.flatten(),
    });
    return;
  }

  const dataset = loadStationsDataset();
  const { status, q } = queryResult.data;

  const filteredStations = dataset.stations.filter((station) => {
    if (status && station.status !== status) {
      return false;
    }
    if (q && q.length > 0 && !matchesSearchQuery(station, q)) {
      return false;
    }
    return true;
  });

  res.status(200).json({
    line: dataset.line,
    lineName: dataset.lineName,
    corridor: dataset.corridor,
    isLiveTelemetry: dataset.isLiveTelemetry,
    disclaimer: dataset.disclaimer,
    lastVerifiedAt: dataset.lastVerifiedAt,
    source: dataset.source,
    count: filteredStations.length,
    totalStations: dataset.stations.length,
    stations: filteredStations,
  });
});
