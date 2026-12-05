import { Router, type Response } from 'express';
import { uploadAudio, uploadImage } from '../middleware/upload';
import {
  GeminiInvalidOutputError,
  GeminiServiceError,
  SupportedLanguageSchema,
  buildSafeFallbackResponse,
  type SupportedLanguage,
} from '../services/geminiClient';
import {
  analyzeAudioBuffer,
  analyzeImageBuffer,
  type AudioAnalysisResponse,
  type ImageAnalysisResponse,
  type MultimodalAnalyzeParams,
} from '../services/multimodalAnalyzer';

export interface AnalyzeRouterOptions {
  analyzeImage?: (params: MultimodalAnalyzeParams) => Promise<ImageAnalysisResponse>;
  analyzeAudio?: (params: MultimodalAnalyzeParams) => Promise<AudioAnalysisResponse>;
  timeoutMs?: number;
}

function parseOptionalLanguage(
  rawLanguage: unknown,
  res: Response,
): { ok: true; language?: SupportedLanguage } | { ok: false } {
  if (rawLanguage === undefined || rawLanguage === '') {
    return { ok: true, language: undefined };
  }
  const parsed = SupportedLanguageSchema.safeParse(rawLanguage);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid language parameter. Expected one of: en, mr, hi.',
      code: 'INVALID_LANGUAGE',
    });
    return { ok: false };
  }
  return { ok: true, language: parsed.data };
}

function handleAnalyzerError(
  err: unknown,
  res: Response,
  fallbackLanguage?: SupportedLanguage,
) {
  if (err instanceof GeminiInvalidOutputError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(fallbackLanguage ? { fallback: buildSafeFallbackResponse(fallbackLanguage) } : {}),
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
    error: 'Multimodal analysis service unavailable',
    code: 'ASSISTANT_UPSTREAM_ERROR',
  });
}

/**
 * Creates `/analyze/image` and `/analyze/audio` routes with memory-only upload validation.
 */
export function createAnalyzeRouter(options: AnalyzeRouterOptions = {}) {
  const router = Router();
  const runImageAnalysis = options.analyzeImage ?? analyzeImageBuffer;
  const runAudioAnalysis = options.analyzeAudio ?? analyzeAudioBuffer;

  router.post('/analyze/image', uploadImage, async (req, res) => {
    const langResult = parseOptionalLanguage(req.body?.language, res);
    if (!langResult.ok) {
      return;
    }

    const file = req.file!;

    try {
      const result = await runImageAnalysis({
        buffer: file.buffer,
        mimeType: file.mimetype,
        preferredLanguage: langResult.language,
        timeoutMs: options.timeoutMs,
      });
      res.status(200).json(result);
    } catch (err) {
      handleAnalyzerError(err, res);
    }
  });

  router.post('/analyze/audio', uploadAudio, async (req, res) => {
    const langResult = parseOptionalLanguage(req.body?.language, res);
    if (!langResult.ok) {
      return;
    }

    const file = req.file!;

    try {
      const result = await runAudioAnalysis({
        buffer: file.buffer,
        mimeType: file.mimetype,
        preferredLanguage: langResult.language,
        timeoutMs: options.timeoutMs,
      });
      res.status(200).json(result);
    } catch (err) {
      handleAnalyzerError(err, res, langResult.language ?? 'en');
    }
  });

  return router;
}

export const analyzeRouter = createAnalyzeRouter();
