import { ApiError } from '@google/genai';
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { MAX_UPLOAD_SIZE_BYTES } from '../middleware/upload';
import { createAnalyzeRouter } from '../routes/analyze';
import {
  GeminiInvalidOutputError,
  GeminiRateLimitError,
  GeminiTimeoutError,
  type GenAIClientLike,
} from '../services/geminiClient';
import {
  ImageAnalysisResponseSchema,
  analyzeAudioBuffer,
  analyzeImageBuffer,
} from '../services/multimodalAnalyzer';

function createMockClient(
  impl: (params: {
    model: string;
    contents: unknown;
    config?: Record<string, unknown>;
  }) => Promise<{ text?: string }>,
): GenAIClientLike {
  return {
    models: {
      generateContent: vi.fn(impl),
    },
  };
}

describe('multimodalAnalyzer service', () => {
  it('extracts station signboard, auto meter, and number plate fields and enforces needsUserConfirmation: true', async () => {
    const signClient = createMockClient(async () => ({
      text: JSON.stringify({
        type: 'station_sign',
        extractedText: 'Shivaji Nagar / शिवाजीनगर',
        plateNumber: null,
        meterFare: null,
        stationName: 'Shivaji Nagar',
        confidenceNote: 'Clear Marathi and English signboard text.',
        needsUserConfirmation: false, // Service must override to true
      }),
    }));

    const signResult = await analyzeImageBuffer({
      buffer: Buffer.from('fake-jpeg-bytes'),
      mimeType: 'image/jpeg',
      apiKey: 'test-key',
      client: signClient,
    });

    expect(signResult.type).toBe('station_sign');
    expect(signResult.stationName).toBe('Shivaji Nagar');
    expect(signResult.needsUserConfirmation).toBe(true);
    expect(ImageAnalysisResponseSchema.safeParse(signResult).success).toBe(true);

    const plateClient = createMockClient(async () => ({
      text: JSON.stringify({
        type: 'number_plate',
        extractedText: 'MH 12 AB 4567',
        plateNumber: 'MH 12 AB 4567',
        meterFare: null,
        stationName: null,
        confidenceNote: 'Visible yellow-black auto plate; please confirm characters.',
        needsUserConfirmation: true,
      }),
    }));

    const plateResult = await analyzeImageBuffer({
      buffer: Buffer.from('fake-png-bytes'),
      mimeType: 'image/png',
      apiKey: 'test-key',
      client: plateClient,
    });

    expect(plateResult.type).toBe('number_plate');
    expect(plateResult.plateNumber).toBe('MH 12 AB 4567');
    expect(plateResult.needsUserConfirmation).toBe(true);

    const meterClient = createMockClient(async () => ({
      text: JSON.stringify({
        type: 'auto_meter',
        extractedText: '₹65.00',
        plateNumber: null,
        meterFare: 65,
        stationName: null,
        confidenceNote: 'Meter display shows 65; verify against Auto Fare Shield.',
        needsUserConfirmation: true,
      }),
    }));

    const meterResult = await analyzeImageBuffer({
      buffer: Buffer.from('fake-webp-bytes'),
      mimeType: 'image/webp',
      apiKey: 'test-key',
      client: meterClient,
    });

    expect(meterResult.type).toBe('auto_meter');
    expect(meterResult.meterFare).toBe(65);
    expect(meterResult.needsUserConfirmation).toBe(true);
  });

  it('transcribes and interprets spoken Marathi/Hindi/English audio and enforces fare routing', async () => {
    const mrAudioClient = createMockClient(async () => ({
      text: JSON.stringify({
        transcript: 'जिल्हा न्यायालयातून अ‍ॅक्वा लाईन कशी पकडायची?',
        intent: 'interchange',
        language: 'mr',
        reply: 'जिल्हा न्यायालय स्थानकावर पिंक लाईन पेड एरियातून बाहेर पडून १५० मी. पुलावरून जा.',
        targetFeature: 'interchange',
        extractedParams: { targetLine: 'aqua' },
        groundedFactsOnly: true,
      }),
    }));

    const mrResult = await analyzeAudioBuffer({
      buffer: Buffer.from('fake-webm-audio'),
      mimeType: 'audio/webm',
      preferredLanguage: 'mr',
      apiKey: 'test-key',
      client: mrAudioClient,
    });

    expect(mrResult.intent).toBe('interchange');
    expect(mrResult.language).toBe('mr');
    expect(mrResult.targetFeature).toBe('interchange');
    expect(mrResult.transcript).toContain('जिल्हा');

    const hiFareAudioClient = createMockClient(async () => ({
      text: JSON.stringify({
        transcript: '4 km ke liye auto wala 140 maang raha hai',
        intent: 'fare_check',
        language: 'hi',
        reply: 'आधिकारिक पुणे आरटीओ मीटर दर जांचने के लिए ऑटो किराया सुरक्षा खोलें।',
        targetFeature: 'assistant',
        extractedParams: { distanceKm: 4, quotedFareInr: 140 },
        groundedFactsOnly: true,
      }),
    }));

    const hiResult = await analyzeAudioBuffer({
      buffer: Buffer.from('fake-wav-audio'),
      mimeType: 'audio/wav',
      apiKey: 'test-key',
      client: hiFareAudioClient,
    });

    expect(hiResult.intent).toBe('fare_check');
    expect(hiResult.targetFeature).toBe('fare');
    expect(hiResult.extractedParams.distanceKm).toBe(4);
    expect(hiResult.extractedParams.quotedFareInr).toBe(140);
  });

  it('rejects schema-invalid outputs, timeouts, and 429 rate limits cleanly', async () => {
    const badSchemaClient = createMockClient(async () => ({
      text: JSON.stringify({ type: 'unknown', extractedText: 'abc' }),
    }));

    await expect(
      analyzeImageBuffer({
        buffer: Buffer.from('bytes'),
        mimeType: 'image/jpeg',
        apiKey: 'test-key',
        client: badSchemaClient,
      }),
    ).rejects.toBeInstanceOf(GeminiInvalidOutputError);

    const slowClient = createMockClient(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ text: '{}' }), 200);
        }),
    );

    await expect(
      analyzeAudioBuffer({
        buffer: Buffer.from('bytes'),
        mimeType: 'audio/mp4',
        timeoutMs: 20,
        apiKey: 'test-key',
        client: slowClient,
      }),
    ).rejects.toBeInstanceOf(GeminiTimeoutError);

    const rateLimitedClient = createMockClient(async () => {
      throw new ApiError({ status: 429, message: 'Quota exceeded' });
    });

    await expect(
      analyzeImageBuffer({
        buffer: Buffer.from('bytes'),
        mimeType: 'image/png',
        apiKey: 'test-key',
        client: rateLimitedClient,
      }),
    ).rejects.toBeInstanceOf(GeminiRateLimitError);
  });
});

describe('POST /api/analyze/image & POST /api/analyze/audio', () => {
  function buildAnalyzeApp(options?: Parameters<typeof createAnalyzeRouter>[0]) {
    const app = express();
    app.use('/api', createAnalyzeRouter(options));
    return app;
  }

  it('returns 400 when no file is uploaded or MIME type is unsupported', async () => {
    const app = buildAnalyzeApp();

    const missingImg = await request(app).post('/api/analyze/image');
    expect(missingImg.status).toBe(400);
    expect(missingImg.body.code).toBe('MISSING_FILE');

    const badImgMime = await request(app)
      .post('/api/analyze/image')
      .attach('file', Buffer.from('hello'), {
        filename: 'doc.pdf',
        contentType: 'application/pdf',
      });
    expect(badImgMime.status).toBe(400);
    expect(badImgMime.body.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    const audioOnImageEndpoint = await request(app)
      .post('/api/analyze/image')
      .attach('file', Buffer.from('audio-bytes'), {
        filename: 'clip.wav',
        contentType: 'audio/wav',
      });
    expect(audioOnImageEndpoint.status).toBe(400);
    expect(audioOnImageEndpoint.body.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    const badAudioMime = await request(app)
      .post('/api/analyze/audio')
      .attach('file', Buffer.from('ogg-bytes'), {
        filename: 'clip.ogg',
        contentType: 'audio/ogg',
      });
    expect(badAudioMime.status).toBe(400);
    expect(badAudioMime.body.code).toBe('UNSUPPORTED_MEDIA_TYPE');
  });

  it('returns 413 when uploaded image or audio exceeds 5 MB limit', async () => {
    const app = buildAnalyzeApp();
    const oversized = Buffer.alloc(MAX_UPLOAD_SIZE_BYTES + 1, 1);

    const imgRes = await request(app)
      .post('/api/analyze/image')
      .attach('file', oversized, {
        filename: 'huge.jpg',
        contentType: 'image/jpeg',
      });
    expect(imgRes.status).toBe(413);
    expect(imgRes.body.code).toBe('FILE_TOO_LARGE');

    const audioRes = await request(app)
      .post('/api/analyze/audio')
      .attach('file', oversized, {
        filename: 'huge.webm',
        contentType: 'audio/webm',
      });
    expect(audioRes.status).toBe(413);
    expect(audioRes.body.code).toBe('FILE_TOO_LARGE');
  });

  it('returns 200 OK with structured extraction payload on valid image upload', async () => {
    const analyzeImage = vi.fn(async () => ({
      type: 'number_plate' as const,
      extractedText: 'MH 14 XY 9988',
      plateNumber: 'MH 14 XY 9988',
      meterFare: null,
      stationName: null,
      confidenceNote: 'Clear rear plate; please verify characters before filing complaint.',
      needsUserConfirmation: true as const,
    }));

    const app = buildAnalyzeApp({ analyzeImage });

    const res = await request(app)
      .post('/api/analyze/image')
      .field('language', 'en')
      .attach('image', Buffer.from('valid-png-data'), {
        filename: 'plate.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(200);
    expect(res.body.type).toBe('number_plate');
    expect(res.body.plateNumber).toBe('MH 14 XY 9988');
    expect(res.body.needsUserConfirmation).toBe(true);
    expect(analyzeImage).toHaveBeenCalledWith(
      expect.objectContaining({
        mimeType: 'image/png',
        preferredLanguage: 'en',
      }),
    );
  });

  it('returns 200 OK with GeminiIntentResponse on valid audio upload', async () => {
    const analyzeAudio = vi.fn(async () => ({
      transcript: 'Balewadi Phata station suru aahe ka?',
      intent: 'station_status' as const,
      language: 'mr' as const,
      reply: 'बालेवाडी फाटा (PMR-15) सध्या वगळलेले आहे.',
      targetFeature: 'stations' as const,
      extractedParams: { stationQuery: 'Balewadi Phata' },
      groundedFactsOnly: true as const,
    }));

    const app = buildAnalyzeApp({ analyzeAudio });

    const res = await request(app)
      .post('/api/analyze/audio')
      .field('language', 'mr')
      .attach('audio', Buffer.from('valid-mp4-audio'), {
        filename: 'voice.mp4',
        contentType: 'audio/mp4',
      });

    expect(res.status).toBe(200);
    expect(res.body.intent).toBe('station_status');
    expect(res.body.language).toBe('mr');
    expect(res.body.targetFeature).toBe('stations');
    expect(res.body.transcript).toContain('Balewadi Phata');
  });

  it('maps invalid LLM output (502 with fallback) and timeouts (504) cleanly', async () => {
    const invalidApp = buildAnalyzeApp({
      analyzeAudio: async () => {
        throw new GeminiInvalidOutputError('Bad multimodal JSON');
      },
    });

    const invalidRes = await request(invalidApp)
      .post('/api/analyze/audio')
      .field('language', 'hi')
      .attach('file', Buffer.from('audio-bytes'), {
        filename: 'query.wav',
        contentType: 'audio/wav',
      });

    expect(invalidRes.status).toBe(502);
    expect(invalidRes.body.code).toBe('INVALID_ASSISTANT_OUTPUT');
    expect(invalidRes.body.fallback.language).toBe('hi');
    expect(invalidRes.body.fallback.groundedFactsOnly).toBe(true);

    const timeoutApp = buildAnalyzeApp({
      analyzeImage: async () => {
        throw new GeminiTimeoutError('Timed out');
      },
    });

    const timeoutRes = await request(timeoutApp)
      .post('/api/analyze/image')
      .attach('file', Buffer.from('img-bytes'), {
        filename: 'sign.webp',
        contentType: 'image/webp',
      });

    expect(timeoutRes.status).toBe(504);
    expect(timeoutRes.body.code).toBe('ASSISTANT_TIMEOUT');
  });
});
