import type { CommuterIntent, GeminiIntentResponse, SupportedLanguage } from '@shared/types';
import { isBrowserOffline } from './offlineData';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export type AssistantTargetFeature =
  | 'stations'
  | 'interchange'
  | 'shuttles'
  | 'fare'
  | 'complaint'
  | 'assistant';

export interface AssistantExtractedParams {
  stationQuery?: string;
  targetLine?: 'pink' | 'purple' | 'aqua';
  origin?: string;
  destination?: string;
  distanceKm?: number;
  quotedFareInr?: number;
  isNightTariff?: boolean;
  complaintCategory?: 'auto_fare' | 'station_facility' | 'shuttle_service' | 'safety' | 'other';
}

export interface AssistantQueryResponse extends GeminiIntentResponse {
  intent: CommuterIntent;
  language: SupportedLanguage;
  reply: string;
  targetFeature: AssistantTargetFeature;
  extractedParams: AssistantExtractedParams;
  groundedFactsOnly: boolean;
}

export interface AssistantErrorPayload {
  error?: string;
  code?: string;
  fallback?: AssistantQueryResponse;
}

export class AssistantApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly isRateLimited: boolean;
  readonly isTimeout: boolean;
  readonly fallback?: AssistantQueryResponse;

  constructor(
    message: string,
    status: number,
    options?: {
      code?: string;
      fallback?: AssistantQueryResponse;
    },
  ) {
    super(message);
    this.name = 'AssistantApiError';
    this.status = status;
    this.code = options?.code;
    this.isRateLimited = status === 429 || options?.code === 'ASSISTANT_RATE_LIMITED';
    this.isTimeout = status === 504 || options?.code === 'ASSISTANT_TIMEOUT';
    this.fallback = options?.fallback;
  }
}

export interface QueryAssistantParams {
  query: string;
  language?: SupportedLanguage;
  signal?: AbortSignal;
}

/**
 * Calls the backend `/api/assistant/query` endpoint (never Gemini directly from the browser).
 */
export async function queryAssistant({
  query,
  language,
  signal,
}: QueryAssistantParams): Promise<AssistantQueryResponse> {
  if (isBrowserOffline()) {
    throw new AssistantApiError(
      'Unavailable offline — Gemini AI assistant requires an internet connection.',
      503,
      { code: 'OFFLINE_UNAVAILABLE' },
    );
  }

  const response = await fetch(`${API_BASE_URL}/api/assistant/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      query,
      ...(language ? { language } : {}),
    }),
    signal,
  });

  if (!response.ok) {
    let payload: AssistantErrorPayload | null = null;
    try {
      payload = (await response.json()) as AssistantErrorPayload;
    } catch {
      // Non-JSON error body; fall back to HTTP status text.
    }

    if (response.status === 429) {
      throw new AssistantApiError(
        payload?.error || 'Too many requests right now. Please wait a moment and try again.',
        429,
        { code: payload?.code ?? 'ASSISTANT_RATE_LIMITED' },
      );
    }

    if (response.status === 504) {
      throw new AssistantApiError(
        payload?.error || 'The assistant took too long to respond. Please try again.',
        504,
        { code: payload?.code ?? 'ASSISTANT_TIMEOUT' },
      );
    }

    throw new AssistantApiError(
      payload?.error || `Unable to reach the assistant (HTTP ${response.status}).`,
      response.status,
      {
        code: payload?.code,
        fallback: payload?.fallback,
      },
    );
  }

  const data = (await response.json()) as Partial<AssistantQueryResponse>;

  if (
    typeof data.reply !== 'string' ||
    typeof data.intent !== 'string' ||
    typeof data.targetFeature !== 'string'
  ) {
    throw new AssistantApiError('Invalid assistant response format received from server.', 502, {
      code: 'INVALID_ASSISTANT_OUTPUT',
    });
  }

  return {
    intent: data.intent,
    language: data.language ?? language ?? 'en',
    reply: data.reply,
    targetFeature: data.targetFeature,
    extractedParams: data.extractedParams ?? {},
    groundedFactsOnly: Boolean(data.groundedFactsOnly),
    actionCard: data.actionCard,
    confidence: data.confidence,
  };
}
