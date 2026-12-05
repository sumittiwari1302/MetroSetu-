import { ApiError } from '@google/genai';
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { createAssistantRouter } from '../routes/assistant';
import {
  GeminiInvalidOutputError,
  GeminiRateLimitError,
  GeminiTimeoutError,
  GeminiUpstreamError,
  buildGroundingSystemPrompt,
  queryGeminiIntent,
  type GenAIClientLike,
} from '../services/geminiClient';

function createMockClient(
  impl: (params: {
    model: string;
    contents: string;
    config?: Record<string, unknown>;
  }) => Promise<{ text?: string }>,
): GenAIClientLike {
  return {
    models: {
      generateContent: vi.fn(impl),
    },
  };
}

describe('geminiClient grounding & structured output', () => {
  it('builds a grounding system prompt containing verified stations, interchange, and shuttle data', () => {
    const prompt = buildGroundingSystemPrompt(true);

    expect(prompt).toContain('Shivaji Nagar');
    expect(prompt).toContain('PMR-23');
    expect(prompt).toContain('150');
    expect(prompt).toContain('Akurdi Railway Station');
    expect(prompt).toContain('NEVER compute final auto-rickshaw fares');
  });

  it('handles English, Marathi, and Hindi intents and respects configurable model', async () => {
    const enClient = createMockClient(async () => ({
      text: JSON.stringify({
        intent: 'station_status',
        language: 'en',
        reply: 'Shivaji Nagar (PMR-22) is currently skipped on Pink Line.',
        targetFeature: 'stations',
        extractedParams: { stationQuery: 'Shivaji Nagar' },
        groundedFactsOnly: true,
        confidence: 0.96,
      }),
    }));

    const enResult = await queryGeminiIntent({
      query: 'Does Pink Line stop at Shivaji Nagar?',
      model: 'gemini-3.8-flash-custom',
      apiKey: 'test-key',
      client: enClient,
    });

    expect(enResult.intent).toBe('station_status');
    expect(enResult.language).toBe('en');
    expect(enResult.targetFeature).toBe('stations');
    expect(enResult.groundedFactsOnly).toBe(true);
    expect(enClient.models.generateContent).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gemini-3.8-flash-custom' }),
    );

    const mrClient = createMockClient(async () => ({
      text: JSON.stringify({
        intent: 'interchange',
        language: 'mr',
        reply: 'जिल्हा न्यायालय स्थानकावर पिंक लाईनमधून बाहेर पडून १५० मी. पुलावरून जावे लागते.',
        targetFeature: 'interchange',
        extractedParams: { targetLine: 'purple' },
        groundedFactsOnly: true,
      }),
    }));

    const mrResult = await queryGeminiIntent({
      query: 'जिल्हा न्यायालयातून पर्पल लाईनला कसे जायचे?',
      preferredLanguage: 'mr',
      apiKey: 'test-key',
      client: mrClient,
    });

    expect(mrResult.intent).toBe('interchange');
    expect(mrResult.language).toBe('mr');
    expect(mrResult.extractedParams.targetLine).toBe('purple');

    const hiClient = createMockClient(async () => ({
      text: JSON.stringify({
        intent: 'shuttle',
        language: 'hi',
        reply: 'वाकड चौक से अकुर्डी रेलवे स्टेशन के लिए PMPML शटल रूट 56 उपलब्ध है।',
        targetFeature: 'shuttles',
        extractedParams: { destination: 'Akurdi Railway Station' },
        groundedFactsOnly: true,
      }),
    }));

    const hiResult = await queryGeminiIntent({
      query: 'Wakad se Akurdi ke liye shuttle kaunsi hai?',
      apiKey: 'test-key',
      client: hiClient,
    });

    expect(hiResult.intent).toBe('shuttle');
    expect(hiResult.language).toBe('hi');
    expect(hiResult.targetFeature).toBe('shuttles');
  });

  it('enforces fare_check routing to fare feature without computing fares', async () => {
    const fareClient = createMockClient(async () => ({
      text: JSON.stringify({
        intent: 'fare_check',
        language: 'en',
        reply: 'Please verify this quote using Auto Fare Shield.',
        targetFeature: 'assistant',
        extractedParams: { distanceKm: 3.5, quotedFareInr: 120 },
        groundedFactsOnly: true,
      }),
    }));

    const result = await queryGeminiIntent({
      query: 'Auto driver is asking 120 rupees for 3.5 km',
      apiKey: 'test-key',
      client: fareClient,
    });

    expect(result.intent).toBe('fare_check');
    expect(result.targetFeature).toBe('fare');
    expect(result.extractedParams.distanceKm).toBe(3.5);
    expect(result.extractedParams.quotedFareInr).toBe(120);
  });

  it('throws GeminiInvalidOutputError on malformed JSON or Zod validation failure', async () => {
    const malformedClient = createMockClient(async () => ({
      text: 'not valid json {{{',
    }));

    await expect(
      queryGeminiIntent({
        query: 'Station status?',
        apiKey: 'test-key',
        client: malformedClient,
      }),
    ).rejects.toBeInstanceOf(GeminiInvalidOutputError);

    const ungroundedClient = createMockClient(async () => ({
      text: JSON.stringify({
        intent: 'general',
        language: 'en',
        reply: 'Guessing answer',
        targetFeature: 'assistant',
        extractedParams: {},
        groundedFactsOnly: false,
      }),
    }));

    await expect(
      queryGeminiIntent({
        query: 'Station status?',
        apiKey: 'test-key',
        client: ungroundedClient,
      }),
    ).rejects.toBeInstanceOf(GeminiInvalidOutputError);
  });

  it('maps timeouts, 429 rate limits, upstream ApiError, and missing API key cleanly', async () => {
    const slowClient = createMockClient(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ text: '{}' }), 200);
        }),
    );

    await expect(
      queryGeminiIntent({
        query: 'Hello',
        timeoutMs: 20,
        apiKey: 'test-key',
        client: slowClient,
      }),
    ).rejects.toBeInstanceOf(GeminiTimeoutError);

    const rateLimitedClient = createMockClient(async () => {
      throw new ApiError({ status: 429, message: 'Quota exceeded' });
    });

    await expect(
      queryGeminiIntent({
        query: 'Hello',
        apiKey: 'test-key',
        client: rateLimitedClient,
      }),
    ).rejects.toBeInstanceOf(GeminiRateLimitError);

    const upstreamFailClient = createMockClient(async () => {
      throw new ApiError({ status: 500, message: 'Internal failure' });
    });

    await expect(
      queryGeminiIntent({
        query: 'Hello',
        apiKey: 'test-key',
        client: upstreamFailClient,
      }),
    ).rejects.toBeInstanceOf(GeminiUpstreamError);

    await expect(
      queryGeminiIntent({
        query: 'Hello',
        apiKey: 'your_gemini_api_key_here',
      }),
    ).rejects.toBeInstanceOf(GeminiUpstreamError);
  });
});

describe('POST /api/assistant/query', () => {
  function buildTestApp(
    queryIntent: Parameters<typeof createAssistantRouter>[0]['queryIntent'],
    rateLimitMax = 30,
  ) {
    const app = express();
    app.use(express.json({ limit: '16kb' }));
    app.use('/api', createAssistantRouter({ queryIntent, rateLimitMax }));
    return app;
  }

  it('returns 200 OK with structured intent response for valid queries', async () => {
    const app = buildTestApp(async ({ preferredLanguage }) => ({
      intent: 'interchange',
      language: preferredLanguage ?? 'mr',
      reply: 'जिल्हा न्यायालयातून अदलाबदलीसाठी स्वतंत्र तिकीट आवश्यक आहे.',
      targetFeature: 'interchange',
      extractedParams: { targetLine: 'aqua' },
      groundedFactsOnly: true,
    }));

    const response = await request(app).post('/api/assistant/query').send({
      query: 'District court madhe aqua line interchange kasa karaycha?',
      language: 'mr',
    });

    expect(response.status).toBe(200);
    expect(response.body.intent).toBe('interchange');
    expect(response.body.language).toBe('mr');
    expect(response.body.targetFeature).toBe('interchange');
    expect(response.body.groundedFactsOnly).toBe(true);
  });

  it('returns 400 for invalid or oversized query text and 413 for oversized payloads', async () => {
    const app = createApp();

    const emptyRes = await request(app).post('/api/assistant/query').send({ query: '   ' });
    expect(emptyRes.status).toBe(400);

    const longQueryRes = await request(app)
      .post('/api/assistant/query')
      .send({ query: 'a'.repeat(501) });
    expect(longQueryRes.status).toBe(400);

    const hugePayloadRes = await request(app)
      .post('/api/assistant/query')
      .send({ query: 'hi', extra: 'x'.repeat(20_000) });
    expect(hugePayloadRes.status).toBe(413);
    expect(hugePayloadRes.body.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('returns 502 with safe fallback on malformed LLM output and 504 on timeout', async () => {
    const invalidApp = buildTestApp(async () => {
      throw new GeminiInvalidOutputError('Bad JSON from model');
    });

    const invalidRes = await request(invalidApp)
      .post('/api/assistant/query')
      .send({ query: 'मेट्रो कधी आहे?', language: 'mr' });

    expect(invalidRes.status).toBe(502);
    expect(invalidRes.body.code).toBe('INVALID_ASSISTANT_OUTPUT');
    expect(invalidRes.body.fallback.language).toBe('mr');
    expect(invalidRes.body.fallback.groundedFactsOnly).toBe(true);

    const timeoutApp = buildTestApp(async () => {
      throw new GeminiTimeoutError('Timed out');
    });

    const timeoutRes = await request(timeoutApp)
      .post('/api/assistant/query')
      .send({ query: 'How to reach Hinjawadi?' });

    expect(timeoutRes.status).toBe(504);
    expect(timeoutRes.body.code).toBe('ASSISTANT_TIMEOUT');
  });

  it('enforces per-route rate limit with 429 response', async () => {
    const app = buildTestApp(
      async () => ({
        intent: 'general',
        language: 'en',
        reply: 'Hello!',
        targetFeature: 'assistant',
        extractedParams: {},
        groundedFactsOnly: true,
      }),
      2,
    );

    expect((await request(app).post('/api/assistant/query').send({ query: '1' })).status).toBe(200);
    expect((await request(app).post('/api/assistant/query').send({ query: '2' })).status).toBe(200);
    const third = await request(app).post('/api/assistant/query').send({ query: '3' });
    expect(third.status).toBe(429);
    expect(third.body.code).toBe('ASSISTANT_RATE_LIMITED');
  });
});
