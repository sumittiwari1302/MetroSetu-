import { createPartFromBase64, Type, type Schema } from '@google/genai';
import { z } from 'zod';
import { loadStationsDataset } from '../routes/stations';
import {
  GEMINI_RESPONSE_JSON_SCHEMA,
  GeminiIntentResponseSchema,
  SupportedLanguageSchema,
  buildGroundingSystemPrompt,
  executeGeminiJson,
  type GenAIClientLike,
  type GroundedGeminiIntentResponse,
  type SupportedLanguage,
} from './geminiClient';

export const ImageSubjectTypeSchema = z.enum([
  'station_sign',
  'auto_meter',
  'number_plate',
  'unknown',
]);
export type ImageSubjectType = z.infer<typeof ImageSubjectTypeSchema>;

export const ImageAnalysisResponseSchema = z
  .object({
    type: ImageSubjectTypeSchema,
    extractedText: z.string(),
    plateNumber: z.string().nullable(),
    meterFare: z.number().nonnegative().nullable(),
    stationName: z.string().nullable(),
    confidenceNote: z.string().min(1),
    needsUserConfirmation: z.literal(true),
  })
  .strict();

export type ImageAnalysisResponse = z.infer<typeof ImageAnalysisResponseSchema>;

export const RawImageAnalysisResponseSchema = ImageAnalysisResponseSchema.extend({
  needsUserConfirmation: z.boolean().optional(),
});

export const GEMINI_IMAGE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    type: {
      type: Type.STRING,
      enum: ['station_sign', 'auto_meter', 'number_plate', 'unknown'],
    },
    extractedText: { type: Type.STRING },
    plateNumber: { type: Type.STRING, nullable: true },
    meterFare: { type: Type.NUMBER, nullable: true },
    stationName: { type: Type.STRING, nullable: true },
    confidenceNote: { type: Type.STRING },
    needsUserConfirmation: { type: Type.BOOLEAN },
  },
  required: [
    'type',
    'extractedText',
    'plateNumber',
    'meterFare',
    'stationName',
    'confidenceNote',
    'needsUserConfirmation',
  ],
};

export const AudioAnalysisResponseSchema = GeminiIntentResponseSchema.extend({
  transcript: z.string().min(1).optional(),
}).strict();

export type AudioAnalysisResponse = z.infer<typeof AudioAnalysisResponseSchema>;

export const GEMINI_AUDIO_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    ...GEMINI_RESPONSE_JSON_SCHEMA.properties,
    transcript: { type: Type.STRING },
  },
  required: [
    ...(GEMINI_RESPONSE_JSON_SCHEMA.required ?? []),
  ],
};

export interface MultimodalAnalyzeParams {
  buffer: Buffer;
  mimeType: string;
  preferredLanguage?: SupportedLanguage;
  timeoutMs?: number;
  model?: string;
  apiKey?: string;
  client?: GenAIClientLike;
}

function buildImageSystemPrompt(): string {
  const stations = loadStationsDataset();
  const verifiedStationNames = stations.stations.map((s) => ({
    code: s.code,
    names: s.names,
    status: s.status,
  }));

  return [
    'You are MetroSetu Pune multimodal extraction assistant.',
    'Analyze the uploaded commuter image and classify it as one of: "station_sign", "auto_meter", "number_plate", or "unknown".',
    'STRICT GUARDRAILS:',
    '1. Extract ONLY text, meter readings, or registration plates clearly visible in the image. Never guess unreadable digits.',
    '2. If it is a metro station signboard, match stationName against the verified Pink Line stations list below when applicable, or keep null if unclear.',
    '3. If it is an auto-rickshaw meter, extract ONLY the visible meterFare number; NEVER calculate or adjust an RTO tariff yourself.',
    '4. If it is a vehicle number plate, extract plateNumber cleanly (e.g. "MH 12 AB 1234") or null if unreadable.',
    '5. ALWAYS set needsUserConfirmation to true and include a clear confidenceNote explaining legibility.',
    '',
    `VERIFIED_PINK_LINE_STATIONS: ${JSON.stringify(verifiedStationNames)}`,
  ].join('\n');
}

/**
 * Extracts structured station signboard, auto meter, or number plate fields from an image buffer.
 */
export async function analyzeImageBuffer(
  params: MultimodalAnalyzeParams,
): Promise<ImageAnalysisResponse> {
  const languageHint = params.preferredLanguage
    ? `Preferred language for confidenceNote: ${SupportedLanguageSchema.parse(params.preferredLanguage)}.`
    : '';
  const prompt = [
    'Extract structured transit information from this image as JSON.',
    languageHint,
  ]
    .filter(Boolean)
    .join(' ');

  const mediaPart = createPartFromBase64(params.buffer.toString('base64'), params.mimeType);

  const rawResult = await executeGeminiJson({
    contents: [{ text: prompt }, mediaPart],
    systemInstruction: buildImageSystemPrompt(),
    responseSchema: GEMINI_IMAGE_RESPONSE_SCHEMA,
    schema: RawImageAnalysisResponseSchema,
    timeoutMs: params.timeoutMs,
    model: params.model,
    apiKey: params.apiKey,
    client: params.client,
  });

  // Always enforce needsUserConfirmation: true before returning extracted fields.
  return ImageAnalysisResponseSchema.parse({
    ...rawResult,
    needsUserConfirmation: true,
  });
}

/**
 * Transcribes and interprets spoken EN/MR/HI commuter audio into a grounded GeminiIntentResponse.
 */
export async function analyzeAudioBuffer(
  params: MultimodalAnalyzeParams,
): Promise<AudioAnalysisResponse> {
  const languageHint = params.preferredLanguage
    ? `[Preferred response language: ${SupportedLanguageSchema.parse(params.preferredLanguage)}]`
    : '';
  const prompt = [
    languageHint,
    'Transcribe this spoken Marathi, Hindi, English, or code-mixed Pune Metro commuter audio query into `transcript`, and classify/answer it strictly grounded on the verified datasets as JSON.',
  ]
    .filter(Boolean)
    .join('\n');

  const mediaPart = createPartFromBase64(params.buffer.toString('base64'), params.mimeType);

  const data = await executeGeminiJson({
    contents: [{ text: prompt }, mediaPart],
    systemInstruction: buildGroundingSystemPrompt(),
    responseSchema: GEMINI_AUDIO_RESPONSE_SCHEMA,
    schema: AudioAnalysisResponseSchema,
    timeoutMs: params.timeoutMs,
    model: params.model,
    apiKey: params.apiKey,
    client: params.client,
  });

  if (data.intent === 'fare_check' && data.targetFeature !== 'fare') {
    return {
      ...data,
      targetFeature: 'fare',
    } as GroundedGeminiIntentResponse & { transcript?: string };
  }

  return data;
}
