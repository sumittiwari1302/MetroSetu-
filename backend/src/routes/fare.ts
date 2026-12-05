import { Router } from 'express';
import {
  FareCalculateInputSchema,
  calculateAutoFare,
  loadTariffConfig,
} from '../services/fareCalculator';

export const fareRouter = Router();

fareRouter.get('/fare/tariff', (_req, res) => {
  const tariff = loadTariffConfig();
  res.json(tariff);
});

fareRouter.post('/fare/calculate', (req, res) => {
  const parsed = FareCalculateInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid fare calculation input',
      details: parsed.error.flatten(),
    });
    return;
  }

  const result = calculateAutoFare(parsed.data);
  res.json(result);
});
