import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  GeminiInvalidOutputError,
  GeminiServiceError,
  SupportedLanguageSchema,
  buildSafeFallbackResponse,
  queryGeminiIntent,
  type GeminiQueryOptions,
  type GroundedGeminiIntentResponse,
} from '../services/geminiClient';

export const MAX_QUERY_CHARS = 500;
const DEFAULT_RATE_LIMIT_MAX = 30;
const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;

export const AssistantQueryRequestSchema = z
  .object({
    query: z
      .string({ required_error: 'Query is required' })
      .trim()
      .min(1, 'Query cannot be empty')
      .max(MAX_QUERY_CHARS, `Query must be at most ${MAX_QUERY_CHARS} characters`),
    language: SupportedLanguageSchema.optional(),
  })
  .strict();

export interface AssistantRouterOptions {
  queryIntent?: (options: GeminiQueryOptions) => Promise<GroundedGeminiIntentResponse>;
  timeoutMs?: number;
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || now >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      res.status(429).json({
        error: 'Too many assistant requests. Please wait before trying again.',
        code: 'ASSISTANT_RATE_LIMITED',
      });
      return;
    }

    existing.count += 1;
    next();
  };
}

/**
 * Creates the `/assistant` router with request validation, rate limiting, and safe error mapping.
 */
export function createAssistantRouter(options: AssistantRouterOptions = {}) {
  const router = Router();
  const runQuery = options.queryIntent ?? queryGeminiIntent;
  const rateLimit = createRateLimiter(
    options.rateLimitMax ?? DEFAULT_RATE_LIMIT_MAX,
    options.rateLimitWindowMs ?? DEFAULT_RATE_LIMIT_WINDOW_MS,
  );

  router.post('/assistant/query', rateLimit, async (req, res) => {
    const parsed = AssistantQueryRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid assistant request payload',
        details: parsed.error.flatten(),
      });
      return;
    }

    const { query, language } = parsed.data;

    try {
      const result = await runQuery({
        query,
        preferredLanguage: language,
        timeoutMs: options.timeoutMs,
      });
      res.status(200).json(result);
    } catch (err) {
      if (err instanceof GeminiInvalidOutputError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
          fallback: buildSafeFallbackResponse(language ?? 'en'),
        });
        return;
      }

      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
        return;
      }

      res.status(502).json({
        error: 'Assistant upstream service unavailable',
        code: 'ASSISTANT_UPSTREAM_ERROR',
      });
    }
  });

  return router;
}

export const assistantRouter = createAssistantRouter();
