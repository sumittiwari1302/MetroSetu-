import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import {
  DistrictCourtInterchange,
  DistrictCourtInterchangeSchema,
  InterchangeQuerySchema,
} from '../schemas/interchange.schema';

const DATASET_CANDIDATE_PATHS = [
  path.resolve(__dirname, '../../../shared/data/interchange.json'),
  path.resolve(process.cwd(), '../shared/data/interchange.json'),
  path.resolve(process.cwd(), 'shared/data/interchange.json'),
];

let cachedDataset: DistrictCourtInterchange | null = null;

function resolveInterchangeDatasetPath(): string {
  const found = DATASET_CANDIDATE_PATHS.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error('Could not locate shared/data/interchange.json');
  }
  return found;
}

export function loadInterchangeDataset(forceReload = false): DistrictCourtInterchange {
  if (cachedDataset && !forceReload) {
    return cachedDataset;
  }

  const rawJson = fs.readFileSync(resolveInterchangeDatasetPath(), 'utf-8');
  const parsed = DistrictCourtInterchangeSchema.parse(JSON.parse(rawJson));
  cachedDataset = parsed;
  return parsed;
}

export const interchangeRouter = Router();

interchangeRouter.get('/interchange/district-court', (req, res) => {
  const queryResult = InterchangeQuerySchema.safeParse({
    line: typeof req.query.line === 'string' ? req.query.line : undefined,
  });

  if (!queryResult.success) {
    res.status(400).json({
      error: 'Invalid query parameters',
      details: queryResult.error.flatten(),
    });
    return;
  }

  const dataset = loadInterchangeDataset();
  const targetLine = queryResult.data.line;

  if (!targetLine) {
    res.status(200).json(dataset);
    return;
  }

  res.status(200).json({
    ...dataset,
    selectedTargetLine: targetLine,
    connectingLines: dataset.connectingLines.filter((conn) => conn.line === targetLine),
    steps: dataset.steps.filter((step) => step.applicableLines.includes(targetLine)),
  });
});
