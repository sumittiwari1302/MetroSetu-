import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DistrictCourtInterchangeResponse } from '@shared/types';
import { LanguageProvider } from '@/context/LanguageContext';
import { InterchangeNavigator } from '@/features/interchange/InterchangeNavigator';
import * as interchangeApi from '@/api/interchange';

function buildMockResponse(
  line: 'purple' | 'aqua'
): DistrictCourtInterchangeResponse {
  return {
    id: 'district-court',
    stationId: 'pmr-23',
    stationCode: 'PMR-23',
    stationNames: {
      en: 'District Court (Civil Court)',
      mr: 'जिल्हा न्यायालय (सिव्हिल कोर्ट)',
      hi: 'जिला न्यायालय (सिविल कोर्ट)',
    },
    fromLine: 'pink',
    toLines: ['purple', 'aqua'],
    selectedTargetLine: line,
    estimatedTotalWalkMinutes: 7,
    bridgeDistanceMeters: 150,
    requiresPaidAreaExit: true,
    requiresSecurityReentry: true,
    isLiveTelemetry: false,
    ticketing: {
      separateTicketRequired: true,
      paidAreaContinuous: false,
      qrRule: {
        en: 'Buy a separate Maha Metro QR ticket after exiting Pink Line.',
        mr: 'पिंक लाईनमधून बाहेर पडल्यानंतर वेगळे महा मेट्रो QR तिकीट घ्या.',
        hi: 'पिंक लाइन से बाहर निकलने के बाद अलग महा मेट्रो QR टिकट लें।',
      },
      ncmcRule: {
        en: 'Tap out at Pink Line AFC gate and tap in at Maha Metro AFC gate.',
        mr: 'पिंक लाईन गेटवर टॅप आऊट करा आणि महा मेट्रो गेटवर टॅप इन करा.',
        hi: 'पिंक लाइन गेट पर टैप आउट करें और महा मेट्रो गेट पर टैप इन करें।',
      },
    },
    connectingLines: [
      line === 'purple'
        ? {
            line: 'purple',
            lineNumber: 1,
            name: { en: 'Purple Line', mr: 'पर्पल लाईन', hi: 'पर्पल लाइन' },
            corridor: {
              en: 'PCMC – Swargate',
              mr: 'पीसीएमसी – स्वारगेट',
              hi: 'पीसीएमसी – स्वारगेट',
            },
            operator: 'Maha Metro',
            stationLevel: 'underground',
            platformDetailsStatus: 'unverified',
            guidance: {
              en: 'Proceed to the underground Purple Line concourse.',
              mr: 'भूमिगत पर्पल लाईन कॉन्कोर्सकडे जा.',
              hi: 'भूमिगत पर्पल लाइन कॉनकोर्स की ओर जाएं।',
            },
          }
        : {
            line: 'aqua',
            lineNumber: 2,
            name: { en: 'Aqua Line', mr: 'अ‍ॅक्वा लाईन', hi: 'एक्वा लाइन' },
            corridor: {
              en: 'Vanaz – Ramwadi',
              mr: 'वनाझ – रामवाडी',
              hi: 'वनाज – रामवाडी',
            },
            operator: 'Maha Metro',
            stationLevel: 'elevated',
            platformDetailsStatus: 'unverified',
            guidance: {
              en: 'Proceed to the elevated Aqua Line concourse.',
              mr: 'उन्नत अ‍ॅक्वा लाईन कॉन्कोर्सकडे जा.',
              hi: 'एलिवेटेड एक्वा लाइन कॉनकोर्स की ओर जाएं।',
            },
          },
    ],
    steps: [
      {
        order: 1,
        id: 'step-exit',
        type: 'paid_area_exit',
        title: {
          en: 'Exit Pink Line paid area',
          mr: 'पिंक लाईन पेड एरियामधून बाहेर पडा',
          hi: 'पिंक लाइन पेड एरिया से बाहर निकलें',
        },
        instruction: {
          en: 'Tap out at the Pink Line AFC gate.',
          mr: 'पिंक लाईन गेटवर टॅप आऊट करा.',
          hi: 'पिंक लाइन गेट पर टैप आउट करें।',
        },
        applicableLines: ['purple', 'aqua'],
        verificationStatus: 'verified',
        accessibility: {
          status: 'verified',
          note: {
            en: 'Wide AFC gate available for wheelchairs.',
            mr: 'व्हीलचेअरसाठी रुंद गेट उपलब्ध आहे.',
            hi: 'व्हीलचेयर के लिए चौड़ा गेट उपलब्ध है।',
          },
        },
      },
      {
        order: 2,
        id: 'step-bridge',
        type: 'footover_bridge',
        title: {
          en: 'Walk ~150m connecting bridge',
          mr: 'सुमारे १५० मीटर पूल चाला',
          hi: 'लगभग 150 मीटर पुल चलें',
        },
        instruction: {
          en: 'Follow overhead signage across the ~150m footover bridge.',
          mr: 'सुमारे १५० मीटर पुलावरून दिशादर्शक फलक पाहत चाला.',
          hi: 'लगभग 150 मीटर फुटओवर ब्रिज पर संकेतों का पालन करें।',
        },
        applicableLines: ['purple', 'aqua'],
        approxDistanceMeters: 150,
        estimatedMinutes: 3,
        verificationStatus: 'verified',
        accessibility: {
          status: 'verified',
          note: {
            en: 'Ramps and tactile tiles are provided on the bridge.',
            mr: 'पुलावर रॅम्प आणि टॅक्टाईल टाईल्स आहेत.',
            hi: 'ब्रिज पर रैंप और टैक्टाइल टाइल्स उपलब्ध हैं।',
          },
        },
      },
    ],
    accessibilitySummary: [
      {
        id: 'acc-1',
        status: 'verified',
        description: {
          en: 'Lifts connect concourse levels.',
          mr: 'कॉन्कोर्स स्तरांदरम्यान लिफ्ट उपलब्ध आहेत.',
          hi: 'कॉनकोर्स स्तरों के बीच लिफ्ट उपलब्ध हैं।',
        },
      },
    ],
    unverifiedItems: ['Exact platform numbers'],
    disclaimer: {
      en: 'Verified static guide; follow on-site signage.',
      mr: 'पडताळलेले स्थिर मार्गदर्शन.',
      hi: 'सत्यापित स्थिर मार्गदर्शिका।',
    },
    lastVerifiedAt: '2026-12-01T10:00:00+05:30',
    source: 'Pune Metro & Maha Metro interchange notice',
  };
}

function renderNavigator() {
  return render(
    <LanguageProvider>
      <InterchangeNavigator />
    </LanguageProvider>
  );
}

describe('InterchangeNavigator', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders numbered steps, ~150m bridge info, and separate QR/NCMC ticketing callout', async () => {
    vi.spyOn(interchangeApi, 'fetchDistrictCourtInterchange').mockResolvedValue(
      buildMockResponse('purple')
    );

    renderNavigator();

    expect(
      await screen.findByText('Exit Pink Line paid area')
    ).toBeInTheDocument();
    expect(screen.getByText('Walk ~150m connecting bridge')).toBeInTheDocument();
    expect(screen.getByText('~150m footover bridge')).toBeInTheDocument();
    expect(
      screen.getByText('Paid Area Exit & Separate Ticketing Required')
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Buy a separate Maha Metro QR ticket/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Tap out at Pink Line AFC gate/i)
    ).toBeInTheDocument();
  });

  it('switches between Purple Line and Aqua Line and fetches line-specific guidance', async () => {
    const fetchSpy = vi
      .spyOn(interchangeApi, 'fetchDistrictCourtInterchange')
      .mockImplementation(async (line) =>
        buildMockResponse(line === 'aqua' ? 'aqua' : 'purple')
      );

    renderNavigator();
    await screen.findByText(/Proceed to the underground Purple Line concourse/i);

    const aquaButton = screen.getByRole('button', { name: /Aqua Line/i });
    fireEvent.click(aquaButton);

    await waitFor(() => {
      expect(
        screen.getByText(/Proceed to the elevated Aqua Line concourse/i)
      ).toBeInTheDocument();
    });

    expect(aquaButton).toHaveAttribute('aria-pressed', 'true');
    expect(fetchSpy).toHaveBeenCalledWith('purple', expect.any(AbortSignal));
    expect(fetchSpy).toHaveBeenCalledWith('aqua', expect.any(AbortSignal));
  });

  it('toggles accessibility notes without cluttering the default view and supports step checkoff', async () => {
    vi.spyOn(interchangeApi, 'fetchDistrictCourtInterchange').mockResolvedValue(
      buildMockResponse('purple')
    );

    renderNavigator();
    await screen.findByText('Exit Pink Line paid area');

    // Hidden by default
    expect(
      screen.queryByTestId('accessibility-note-step-exit')
    ).not.toBeInTheDocument();

    const toggleButton = screen.getByRole('button', {
      name: /Show accessibility notes/i,
    });
    fireEvent.click(toggleButton);

    expect(
      screen.getByTestId('accessibility-note-step-exit')
    ).toHaveTextContent('Wide AFC gate available for wheelchairs.');
    expect(screen.getByText('Station Accessibility Summary')).toBeInTheDocument();

    // Step checkoff
    const stepCheckbox = screen.getByRole('checkbox', {
      name: /Mark step 1: Exit Pink Line paid area/i,
    });
    expect(stepCheckbox).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(stepCheckbox);
    expect(stepCheckbox).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('1 of 2 steps completed')).toBeInTheDocument();
  });

  it('renders graceful error state and allows retrying on API failure', async () => {
    const fetchSpy = vi
      .spyOn(interchangeApi, 'fetchDistrictCourtInterchange')
      .mockRejectedValueOnce(new Error('Interchange API unavailable'))
      .mockResolvedValueOnce(buildMockResponse('purple'));

    renderNavigator();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load interchange guide');
    expect(alert).toHaveTextContent('Interchange API unavailable');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(screen.getByText('Exit Pink Line paid area')).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
