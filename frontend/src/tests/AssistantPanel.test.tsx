import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AssistantApiError, type AssistantQueryResponse } from '@/api/assistant';
import * as assistantApi from '@/api/assistant';
import { LanguageProvider } from '@/context/LanguageContext';
import { AssistantPanel } from '@/features/assistant/AssistantPanel';

function setNavigatorOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value: online,
  });
}

describe('AssistantPanel', () => {
  beforeEach(() => {
    setNavigatorOnline(true);
    document.documentElement.lang = 'en';
    vi.restoreAllMocks();
  });

  afterEach(() => {
    setNavigatorOnline(true);
    vi.restoreAllMocks();
  });

  it('renders English, Marathi, and Hindi sample prompt chips with Devanagari support', () => {
    render(
      <LanguageProvider initialLanguage="en">
        <AssistantPanel />
      </LanguageProvider>,
    );

    expect(
      screen.getByRole('button', { name: /Does Pink Line stop at Shivaji Nagar\?/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /District Court la line kashi change karaychi\?/i }),
    ).toBeInTheDocument();

    const marathiChip = screen.getByRole('button', {
      name: /जिल्हा न्यायालयातून पर्पल लाईनला कसे जायचे\?/i,
    });
    expect(marathiChip).toHaveAttribute('lang', 'mr');

    const hindiChip = screen.getByRole('button', {
      name: /वाकड चौक से अकुर्डी के लिए शटल कौनसी है\?/i,
    });
    expect(hindiChip).toHaveAttribute('lang', 'hi');
  });

  it('submits typed query, displays grounded reply, and routes via targetFeature action button', async () => {
    const mockResponse: AssistantQueryResponse = {
      intent: 'interchange',
      language: 'mr',
      reply: 'जिल्हा न्यायालय स्थानकावर पिंक लाईनमधून बाहेर पडून १५० मी. पादचारी पुलावरून जावे लागते.',
      targetFeature: 'interchange',
      extractedParams: { targetLine: 'purple' },
      groundedFactsOnly: true,
    };

    const querySpy = vi
      .spyOn(assistantApi, 'queryAssistant')
      .mockResolvedValueOnce(mockResponse);

    const onNavigate = vi.fn();
    const onFeatureAction = vi.fn();

    render(
      <LanguageProvider initialLanguage="en">
        <AssistantPanel onNavigate={onNavigate} onFeatureAction={onFeatureAction} />
      </LanguageProvider>,
    );

    const input = screen.getByLabelText('Ask MetroSetu Assistant');
    fireEvent.change(input, {
      target: { value: 'District Court la line kashi change karaychi?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));

    expect(querySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        query: 'District Court la line kashi change karaychi?',
        language: 'en',
      }),
    );

    expect(
      await screen.findByText(
        'जिल्हा न्यायालय स्थानकावर पिंक लाईनमधून बाहेर पडून १५० मी. पादचारी पुलावरून जावे लागते.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('सत्यापित डेटावर आधारित')).toBeInTheDocument();
    expect(screen.getByText('PURPLE Line')).toBeInTheDocument();

    const actionBtn = screen.getByRole('button', { name: 'Open District Court Guide' });
    fireEvent.click(actionBtn);

    expect(onFeatureAction).toHaveBeenCalledWith('interchange', { targetLine: 'purple' });
    expect(onNavigate).toHaveBeenCalledWith('interchange');
  });

  it('submits a sample prompt chip and routes fare_check queries to Auto Fare tab', async () => {
    const fareResponse: AssistantQueryResponse = {
      intent: 'fare_check',
      language: 'en',
      reply: 'Use Auto Fare Shield to verify the official Pune RTO meter tariff for 3.5 km.',
      targetFeature: 'fare',
      extractedParams: { distanceKm: 3.5, quotedFareInr: 120 },
      groundedFactsOnly: true,
    };

    vi.spyOn(assistantApi, 'queryAssistant').mockResolvedValueOnce(fareResponse);
    const onNavigate = vi.fn();

    render(
      <LanguageProvider initialLanguage="en">
        <AssistantPanel onNavigate={onNavigate} />
      </LanguageProvider>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Auto driver asking ₹120 for 3\.5 km/i }),
    );

    expect(
      await screen.findByText(
        'Use Auto Fare Shield to verify the official Pune RTO meter tariff for 3.5 km.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('3.5 km')).toBeInTheDocument();
    expect(screen.getByText('Quoted ₹120')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Check Auto Fare' }));
    expect(onNavigate).toHaveBeenCalledWith('fare');
  });

  it('shows loading indicator and handles rate-limit / error states with retry', async () => {
    let rejectFirst!: (reason?: unknown) => void;
    const firstPromise = new Promise<AssistantQueryResponse>((_resolve, reject) => {
      rejectFirst = reject;
    });

    const querySpy = vi
      .spyOn(assistantApi, 'queryAssistant')
      .mockReturnValueOnce(firstPromise)
      .mockResolvedValueOnce({
        intent: 'station_status',
        language: 'en',
        reply: 'Shivaji Nagar (PMR-22) is currently skipped on Pink Line.',
        targetFeature: 'stations',
        extractedParams: { stationQuery: 'Shivaji Nagar' },
        groundedFactsOnly: true,
      });

    render(
      <LanguageProvider initialLanguage="en">
        <AssistantPanel />
      </LanguageProvider>,
    );

    const input = screen.getByLabelText('Ask MetroSetu Assistant');
    fireEvent.change(input, { target: { value: 'Does Pink Line stop at Shivaji Nagar?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));

    expect(
      screen.getByRole('status', { name: 'Checking verified transit guide' }),
    ).toBeInTheDocument();

    await act(async () => {
      rejectFirst(
        new AssistantApiError('Rate limit exceeded. Please wait.', 429, {
          code: 'ASSISTANT_RATE_LIMITED',
        }),
      );
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests');
    expect(screen.getByRole('alert')).toHaveTextContent('Rate limit exceeded. Please wait.');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(querySpy).toHaveBeenCalledTimes(2);
    });
    expect(
      await screen.findByText('Shivaji Nagar (PMR-22) is currently skipped on Pink Line.'),
    ).toBeInTheDocument();
  });

  it('displays offline warning and disables submitting queries while offline', () => {
    setNavigatorOnline(false);

    render(
      <LanguageProvider initialLanguage="en">
        <AssistantPanel />
      </LanguageProvider>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Assistant unavailable offline');
    expect(screen.getByLabelText('Ask MetroSetu Assistant')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ask' })).toBeDisabled();
  });
});
