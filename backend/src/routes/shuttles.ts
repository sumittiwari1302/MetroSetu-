import { Router } from 'express';
import { z } from 'zod';
import { matchShuttles } from '../services/shuttleMatcher';

export const shuttlesRouter = Router();

const ShuttleQuerySchema = z.object({
  destination: z.string().trim().max(120).optional(),
  station: z.string().trim().max(120).optional(),
});

shuttlesRouter.get('/shuttles', (req, res) => {
  const parsed = ShuttleQuerySchema.safeParse({
    destination: typeof req.query.destination === 'string' ? req.query.destination : undefined,
    station: typeof req.query.station === 'string' ? req.query.station : undefined,
  });

  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid shuttle query parameters',
      details: parsed.error.flatten(),
    });
    return;
  }

  const result = matchShuttles(parsed.data);
  res.json(result);
});
