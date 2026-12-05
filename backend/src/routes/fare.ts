import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import {
  FareCalculateRequestSchema,
  PuneRtaTariffSchema,
} from '../schemas/fare.schema';
import {
  calculateAutoFare,
  PuneRtaTariff,
} from '../services/fareCalculator';

const TARIFF_CANDIDATE_PATHS = [
  path.resolve(__dirname, '../../../shared/data/tariff.json'),
  path.resolve(process.cwd(), '../shared/data/tariff.json'),
  path.resolve(process.cwd(), 'shared/data/tariff.json'),
];

let cachedTariff: PuneRtaTariff | null = null;

function resolveTariffConfigPath(): string {
  const found = TARIFF_CANDIDATE_PATHS.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error('Could not locate shared/data/tariff.json');
  }
  return found;
}

/**
 * Loads and strictly schema-validates the configurable Pune RTA tariff dataset.
 */
export function loadTariffConfig(forceReload = false): PuneRtaTariff {
  if (cachedTariff && !forceReload) {
    return cachedTariff;
  }

  const rawJson = fs.readFileSync(resolveTariffConfigPath(), 'utf-8');
  const parsed = PuneRtaTariffSchema.parse(JSON.parse(rawJson));
  cachedTariff = parsed;
  return parsed;
}

export const fareRouter = Router();

fareRouter.get('/fare/tariff', (_req, res) => {
  const tariff = loadTariffConfig();
  res.status(200).json(tariff);
});

fareRouter.post('/fare/calculate', (req, res) => {
  const parsed = FareCalculateRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    const messages = parsed.error.issues.map((issue) => {
      const pathLabel = issue.path.length > 0 ? issue.path.join('.') : 'body';
      return `${pathLabel}: ${issue.message}`;
    });

    res.status(400).json({
      error: messages[0] ?? 'Invalid fare calculation input',
      messages,
      details: parsed.error.flatten(),
    });
    return;
  }

  const tariff = loadTariffConfig();
  const result = calculateAutoFare(parsed.data, tariff);
  res.status(200).json(result);
});
