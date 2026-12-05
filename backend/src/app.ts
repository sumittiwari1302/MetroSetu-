import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { analyzeRouter } from './routes/analyze';
import { assistantRouter } from './routes/assistant';
import { complaintsRouter } from './routes/complaints';
import { fareRouter } from './routes/fare';
import { healthRouter } from './routes/health';
import { interchangeRouter } from './routes/interchange';
import { shuttlesRouter } from './routes/shuttles';
import { stationsRouter } from './routes/stations';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '16kb' }));

  app.use('/api', analyzeRouter);
  app.use('/api', assistantRouter);
  app.use('/api', complaintsRouter);
  app.use('/api', fareRouter);
  app.use('/api', healthRouter);
  app.use('/api', interchangeRouter);
  app.use('/api', shuttlesRouter);
  app.use('/api', stationsRouter);

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (
      typeof err === 'object' &&
      err !== null &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({
        error: 'Request payload exceeds size limit',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }
    next(err);
  });

  return app;
}
