import { ApiError, GoogleGenAI, Type, type ContentListUnion, type Schema } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env';
import { loadInterchangeDataset } from '../routes/interchange';
import { loadStationsDataset } from '../routes/stations';
import { loadShuttleDataset } from './shuttleMatcher';

export const SupportedLanguageSchema = z.enum(['en', 'mr', 'hi']);
export type SupportedLanguage = z.infer<typeof SupportedLanguageSchema>;

export const CommuterIntentSchema = z.enum([
  'station_status',
  'interchange',
  'shuttle',
  'fare_check',
  'complaint',
  'general',
]);
export type CommuterIntent = z.infer<typeof CommuterIntentSchema>;

export const TargetFeatureSchema = z.enum([
  'stations',
  'interchange',
  'shuttles',
  'fare',
  'complaint',
  'assistant',
]);
export type TargetFeature = z.infer<typeof TargetFeatureSchema>;

export const ExtractedParamsSchema = z
  .object({
    stationQuery: z.string().min(1).optional(),
    targetLine: z.enum(['pink', 'purple', 'aqua']).optional(),
    origin: z.string().min(1).optional(),
    destination: z.string().min(1).optional(),
    distanceKm: z.number().positive().optional(),
    quotedFareInr: z.number().nonnegative().optional(),
    isNightTariff: z.boolean().optional(),
    complaintCategory: z
      .enum(['auto_fare', 'station_facility', 'shuttle_service', 'safety', 'other'])
      .optional(),
  })
  .strict();

export type ExtractedParams = z.infer<typeof ExtractedParamsSchema>;

export const GeminiIntentResponseSchema = z
  .object({
    intent: CommuterIntentSchema,
    language: SupportedLanguageSchema,
    reply: z.string().min(1),
    targetFeature: TargetFeatureSchema,
    extractedParams: ExtractedParamsSchema.default({}),
    groundedFactsOnly: z.literal(true),
    actionCard: z
      .object({
        type: CommuterIntentSchema,
        title: z.string().min(1),
        payload: z.record(z.unknown()).optional(),
      })
      .optional(),
    confidence: z.number().min(0).max(1).optional(),
  })
  .strict();

export type GroundedGeminiIntentResponse = z.infer<typeof GeminiIntentResponseSchema>;

export const GEMINI_RESPONSE_JSON_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    intent: {
      type: Type.STRING,
      enum: ['station_status', 'interchange', 'shuttle', 'fare_check', 'complaint', 'general'],
    },
    language: {
      type: Type.STRING,
      enum: ['en', 'mr', 'hi'],
    },
    reply: {
      type: Type.STRING,
    },
    targetFeature: {
      type: Type.STRING,
      enum: ['stations', 'interchange', 'shuttles', 'fare', 'complaint', 'assistant'],
    },
    extractedParams: {
      type: Type.OBJECT,
      properties: {
        stationQuery: { type: Type.STRING },
        targetLine: { type: Type.STRING, enum: ['pink', 'purple', 'aqua'] },
        origin: { type: Type.STRING },
        destination: { type: Type.STRING },
        distanceKm: { type: Type.NUMBER },
        quotedFareInr: { type: Type.NUMBER },
        isNightTariff: { type: Type.BOOLEAN },
        complaintCategory: {
          type: Type.STRING,
          enum: ['auto_fare', 'station_facility', 'shuttle_service', 'safety', 'other'],
        },
      },
    },
    groundedFactsOnly: {
      type: Type.BOOLEAN,
    },
    confidence: {
      type: Type.NUMBER,
    },
  },
  required: ['intent', 'language', 'reply', 'targetFeature', 'extractedParams', 'groundedFactsOnly'],
};

export class GeminiServiceError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class GeminiTimeoutError extends GeminiServiceError {
  constructor(message = 'Assistant request timed out') {
    super(message, 504, 'ASSISTANT_TIMEOUT');
    this.name = 'GeminiTimeoutError';
  }
}

export class GeminiInvalidOutputError extends GeminiServiceError {
  constructor(message = 'Assistant returned an invalid structured response') {
    super(message, 502, 'INVALID_ASSISTANT_OUTPUT');
    this.name = 'GeminiInvalidOutputError';
  }
}

export class GeminiRateLimitError extends GeminiServiceError {
  constructor(message = 'Assistant rate limit reached. Please try again shortly.') {
    super(message, 429, 'ASSISTANT_RATE_LIMITED');
    this.name = 'GeminiRateLimitError';
  }
}

export class GeminiUpstreamError extends GeminiServiceError {
  constructor(message = 'Assistant upstream service unavailable') {
    super(message, 502, 'ASSISTANT_UPSTREAM_ERROR');
    this.name = 'GeminiUpstreamError';
  }
}

const DEFAULT_TIMEOUT_MS = 12_000;

let cachedSystemPrompt: string | null = null;

/**
 * Builds the strict grounding system instruction from verified static datasets.
 */
export function buildGroundingSystemPrompt(forceRebuild = false): string {
  if (cachedSystemPrompt && !forceRebuild) {
    return cachedSystemPrompt;
  }

  const stations = loadStationsDataset();
  const interchange = loadInterchangeDataset();
  const shuttles = loadShuttleDataset();

  const stationSummary = stations.stations.map((s) => ({
    id: s.id,
    code: s.code,
    names: s.names,
    status: s.status,
    isInterchange: s.isInterchange,
    interchangeLines: s.interchangeLines,
    verifiedAlternativeNotes: s.verifiedAlternativeNotes,
  }));

  const interchangeSummary = {
    station: interchange.stationNames,
    bridgeDistanceMeters: interchange.bridgeDistanceMeters,
    estimatedTotalWalkMinutes: interchange.estimatedTotalWalkMinutes,
    requiresPaidAreaExit: interchange.requiresPaidAreaExit,
    requiresSecurityReentry: interchange.requiresSecurityReentry,
    ticketing: {
      separateTicketRequired: interchange.ticketing.separateTicketRequired,
      paidAreaContinuous: interchange.ticketing.paidAreaContinuous,
      qrRule: interchange.ticketing.qrRule.en,
      ncmcRule: interchange.ticketing.ncmcRule.en,
    },
    connectingLines: interchange.connectingLines.map((c) => ({
      line: c.line,
      name: c.name.en,
      corridor: c.corridor.en,
      stationLevel: c.stationLevel,
      platformDetailsStatus: c.platformDetailsStatus,
    })),
    unverifiedItems: interchange.unverifiedItems,
  };

  const shuttleSummary = shuttles.map((r) => ({
    routeNumber: r.routeNumber,
    metroStation: r.metroStation,
    origin: r.origin,
    destination: r.destination,
    viaStops: r.viaStops,
    boardingPoint: r.boardingPoint,
    liveEtaStatus: r.liveEtaStatus,
  }));

  cachedSystemPrompt = [
    'You are MetroSetu Pune Assistant, a multilingual urban transit helper supporting English (en), Marathi (mr), Hindi (hi), and code-mixed queries.',
    'STRICT GUARDRAILS:',
    '1. Ground every factual claim strictly on the verified JSON datasets below. Never invent stations, timings, live train ETAs, shuttle bays, gate numbers, or lift IDs.',
    '2. If information is unverified (such as exact lift IDs, gate numbers, or live bus ETA), state clearly that it is unverified/unavailable.',
    '3. NEVER compute final auto-rickshaw fares. For any fare or meter query, set intent="fare_check", targetFeature="fare", extract distanceKm/quotedFareInr/origin/destination/isNightTariff into extractedParams, and advise the user to check the official RTO Auto Fare Shield calculator.',
    '4. Respond in the commuter language ("en", "mr", or "hi") matching their query (or requested language hint if provided).',
    '5. Output ONLY valid JSON matching the required schema with groundedFactsOnly set to true.',
    '',
    `VERIFIED_PINK_LINE_STATIONS: ${JSON.stringify(stationSummary)}`,
    `VERIFIED_DISTRICT_COURT_INTERCHANGE: ${JSON.stringify(interchangeSummary)}`,
    `VERIFIED_PMPML_SHUTTLES: ${JSON.stringify(shuttleSummary)}`,
  ].join('\n');

  return cachedSystemPrompt;
}

export interface GenAIModelLike {
  generateContent(params: {
    model: string;
    contents: ContentListUnion;
    config?: Record<string, unknown>;
  }): Promise<{ text?: string }>;
}

export interface GenAIClientLike {
  models: GenAIModelLike;
}

export interface GeminiJsonRequestOptions<T> {
  contents: ContentListUnion;
  systemInstruction: string;
  responseSchema: Schema;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
  timeoutMs?: number;
  model?: string;
  apiKey?: string;
  client?: GenAIClientLike;
  temperature?: number;
}

/**
 * Shared server-side `@google/genai` JSON invocation with timeout, error mapping, and Zod validation.
 */
export async function executeGeminiJson<T>(
  options: GeminiJsonRequestOptions<T>,
): Promise<T> {
  const apiKey = options.apiKey ?? env.GEMINI_API_KEY;
  const model = options.model ?? env.GEMINI_MODEL;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (!options.client && isPlaceholderApiKey(apiKey)) {
    throw new GeminiUpstreamError('GEMINI_API_KEY is not configured on the server');
  }

  const client: GenAIClientLike = options.client ?? new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new GeminiTimeoutError(`Gemini request exceeded ${timeoutMs}ms timeout`));
    }, timeoutMs);
  });

  let rawResponseText: string | undefined;

  try {
    const response = await Promise.race([
      client.models.generateContent({
        model,
        contents: options.contents,
        config: {
          systemInstruction: options.systemInstruction,
          temperature: options.temperature ?? 0.1,
          responseMimeType: 'application/json',
          responseSchema: options.responseSchema,
          abortSignal: controller.signal,
        },
      }),
      timeoutPromise,
    ]);

    rawResponseText = response?.text;
  } catch (err) {
    throw mapUpstreamError(err);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }

  if (!rawResponseText || rawResponseText.trim().length === 0) {
    throw new GeminiInvalidOutputError('Assistant returned an empty response');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawResponseText);
  } catch {
    throw new GeminiInvalidOutputError('Assistant output was not valid JSON');
  }

  const validated = options.schema.safeParse(parsedJson);
  if (!validated.success) {
    throw new GeminiInvalidOutputError('Assistant output failed schema validation');
  }

  return validated.data;
}

export interface GeminiQueryOptions {
  query: string;
  preferredLanguage?: SupportedLanguage;
  timeoutMs?: number;
  model?: string;
  apiKey?: string;
  client?: GenAIClientLike;
}

const FALLBACK_REPLIES: Record<SupportedLanguage, string> = {
  en: 'Unable to verify an assistant response right now. Please use the Stations, Interchange, Shuttles, or Auto Fare tabs directly.',
  mr: 'सध्या मदतनीस प्रतिसाद सत्यापित करता आला नाही. कृपया थेट स्थानके, अदलाबदल, शटल किंवा रिक्षा भाडे विभाग वापरा.',
  hi: 'अभी सहायक उत्तर सत्यापित नहीं हो सका। कृपया सीधे स्टेशन, इंटरचेंज, शटल या ऑटो किराया टैब का उपयोग करें।',
};

export function buildSafeFallbackResponse(
  language: SupportedLanguage = 'en',
): GroundedGeminiIntentResponse {
  return {
    intent: 'general',
    language,
    reply: FALLBACK_REPLIES[language],
    targetFeature: 'assistant',
    extractedParams: {},
    groundedFactsOnly: true,
  };
}

function isPlaceholderApiKey(key: string): boolean {
  const trimmed = key.trim();
  return trimmed.length === 0 || trimmed === 'your_gemini_api_key_here';
}

function mapUpstreamError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) {
    return err;
  }

  if (err instanceof ApiError) {
    if (err.status === 429) {
      return new GeminiRateLimitError();
    }
    if (err.status === 408 || err.status === 504) {
      return new GeminiTimeoutError();
    }
    return new GeminiUpstreamError(`Gemini API error (${err.status})`);
  }

  if (err instanceof Error) {
    if (err.name === 'AbortError' || /timeout|timed out/i.test(err.message)) {
      return new GeminiTimeoutError();
    }
    if (/429|rate limit|quota|resource_exhausted/i.test(err.message)) {
      return new GeminiRateLimitError();
    }
  }

  return new GeminiUpstreamError();
}

/**
 * Executes a grounded multilingual commuter query via `@google/genai` and validates output with Zod.
 */
export async function queryGeminiIntent(
  options: GeminiQueryOptions,
): Promise<GroundedGeminiIntentResponse> {
  const systemInstruction = buildGroundingSystemPrompt();
  const userPrompt = options.preferredLanguage
    ? `[Preferred response language: ${options.preferredLanguage}]\nCommuter query: ${options.query}`
    : `Commuter query: ${options.query}`;

  const data = await executeGeminiJson({
    contents: userPrompt,
    systemInstruction,
    responseSchema: GEMINI_RESPONSE_JSON_SCHEMA,
    schema: GeminiIntentResponseSchema,
    timeoutMs: options.timeoutMs,
    model: options.model,
    apiKey: options.apiKey,
    client: options.client,
  });

  // Enforce deterministic Auto Fare Shield guardrail: fare queries always route to 'fare'.
  if (data.intent === 'fare_check' && data.targetFeature !== 'fare') {
    return {
      ...data,
      targetFeature: 'fare',
    };
  }

  return data;
}
