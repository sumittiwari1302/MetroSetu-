import { isBrowserOffline } from './offlineData';

export type AnalyzeTarget = 'auto_fare' | 'station_search' | 'complaint_draft';

export interface ExtractedMultimodalFields {
  plateNumber?: string;
  meterFareInr?: number;
  stationName?: string;
  transcript?: string;
  confidenceNote?: string;
}

export interface AnalyzeResponse {
  sourceType: 'image' | 'audio';
  extracted: ExtractedMultimodalFields;
  suggestedTarget: AnalyzeTarget;
  requiresConfirmation: true;
}

export class AnalyzeApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AnalyzeApiError';
    this.status = status;
  }
}

const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8080'
).replace(/\/$/, '');

async function postAnalyzeForm(formData: FormData, signal?: AbortSignal): Promise<AnalyzeResponse> {
  if (isBrowserOffline()) {
    throw new AnalyzeApiError(
      'Unavailable offline — photo and voice analysis require an internet connection.',
      503,
    );
  }

  const response = await fetch(`${API_BASE_URL}/api/analyze`, {
    method: 'POST',
    body: formData,
    signal,
  });

  if (!response.ok) {
    let errorMessage = `Analysis failed (HTTP ${response.status})`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) {
        errorMessage = payload.error;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new AnalyzeApiError(errorMessage, response.status);
  }

  return (await response.json()) as AnalyzeResponse;
}

/**
 * Sends a captured/uploaded image to `/api/analyze` for OCR/vision extraction.
 * Extracted values must always be confirmed by the user before applying.
 */
export async function analyzeImage(file: File, signal?: AbortSignal): Promise<AnalyzeResponse> {
  const formData = new FormData();
  formData.append('kind', 'image');
  formData.append('file', file);
  return postAnalyzeForm(formData, signal);
}

/**
 * Sends a recorded voice clip to `/api/analyze` for speech transcription and entity extraction.
 * Extracted values must always be confirmed by the user before applying.
 */
export async function analyzeAudio(
  blob: Blob,
  filename = 'voice-query.webm',
  signal?: AbortSignal,
): Promise<AnalyzeResponse> {
  const formData = new FormData();
  formData.append('kind', 'audio');
  formData.append('file', blob, filename);
  return postAnalyzeForm(formData, signal);
}
