import express from 'express';
import cors from 'cors';
import { healthRouter } from './routes/health';
import { fareRouter } from './routes/fare';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.use('/api', healthRouter);
  app.use('/api', fareRouter);

  return app;
}
