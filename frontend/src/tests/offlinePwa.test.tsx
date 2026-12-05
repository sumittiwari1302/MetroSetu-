import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeAudio, analyzeImage } from '@/api/analyze';
import { queryAssistant } from '@/api/assistant';
import { calculateAutoFare } from '@/api/fare';
import { fetchDistrictCourtInterchange } from '@/api/interchange';
import {
  calculateOfflineAutoFare,
  getOfflineInterchange,
  getOfflineShuttles,
  getOfflineStations,
} from '@/api/offlineData';
import { fetchShuttles } from '@/api/shuttles';
import { fetchStations } from '@/api/stations';
import { LanguageProvider } from '@/context/LanguageContext';
import { AutoFareShield } from '@/features/fare/AutoFareShield';
import { InterchangeNavigator } from '@/features/interchange/InterchangeNavigator';
import { SnapSpeakPanel } from '@/features/multimodal/SnapSpeakPanel';
import { ShuttleDiscovery } from '@/features/shuttles/ShuttleDiscovery';
import { StationExplorer } from '@/features/stations/StationExplorer';
import { calculateAutoFareOffline } from '@/lib/offlineFareCalculator';

function setNavigatorOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value: online,
  });
}

describe('Offline fare calculator & bundled static data helpers', () => {
  it('calculates deterministic Pune RTA auto fare accurately offline', () => {
    const baseTrip = calculateAutoFareOffline({ distanceKm: 1.5 });
    expect(baseTrip.baseFareInr).toBe(30);
    expect(baseTrip.additionalDistanceKm).toBe(0);
    expect(baseTrip.totalEstimatedFareInr).toBe(30);

    const overchargeTrip = calculateOfflineAutoFare({
      distanceKm: 3.5,
      quotedFareInr: 120,
      isNight: false,
      luggageItems: 0,
    });
    expect(overchargeTrip.baseFareInr).toBe(30);
    expect(overchargeTrip.distanceFareInr).toBe(40);
    expect(overchargeTrip.totalEstimatedFareInr).toBe(70);
    expect(overchargeTrip.comparison).toEqual({
      quotedFareInr: 120,
      differenceInr: 50,
      overchargePercentage: 71.43,
      isOvercharged: true,
    });

    const nightWithLuggage = calculateOfflineAutoFare({
      distanceKm: 3.5,
      isNight: true,
      luggageItems: 2,
    });
    expect(nightWithLuggage.nightSurchargeInr).toBe(17.5);
    expect(nightWithLuggage.luggageFeeInr).toBe(6);
    expect(nightWithLuggage.totalEstimatedFareInr).toBe(93.5);

    expect(() => calculateAutoFareOffline({ distanceKm: 0 })).toThrow(
      /greater than 0 km/i,
    );
  });

  it('serves verified stations, interchange, and filtered shuttles from bundled static JSON', () => {
    const stations = getOfflineStations();
    expect(stations.totalStations).toBe(23);
    expect(stations.isLiveTelemetry).toBe(false);

    const interchange = getOfflineInterchange('purple');
    expect(interchange.bridgeDistanceMeters).toBe(150);
    expect(interchange.connectingLines).toHaveLength(1);
    expect(interchange.connectingLines[0].line).toBe('purple');

    const shuttles = getOfflineShuttles({
      station: 'Wakad Chowk',
      destination: 'Akurdi',
    });
    expect(shuttles.liveTimingAvailable).toBe(false);
    expect(shuttles.routes.map((r) => r.routeNumber)).toEqual(['56']);
  });
});

describe('API offline fallbacks & explicit unavailable-offline errors', () => {
  beforeEach(() => {
    setNavigatorOnline(false);
  });

  afterEach(() => {
    setNavigatorOnline(true);
    vi.restoreAllMocks();
  });

  it('resolves stations, interchange, shuttles, and fare calculation offline without network fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const stations = await fetchStations();
    expect(stations.stations.length).toBe(23);

    const interchange = await fetchDistrictCourtInterchange('aqua');
    expect(interchange.connectingLines[0].line).toBe('aqua');

    const shuttles = await fetchShuttles({ destination: 'Megapolis' });
    expect(shuttles.routes.map((r) => r.routeNumber)).toEqual(['41']);

    const fare = await calculateAutoFare({ distanceKm: 3.5, quotedFareInr: 120 });
    expect(fare.totalEstimatedFareInr).toBe(70);
    expect(fare.comparison?.differenceInr).toBe(50);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('falls back to offline data when fetch rejects with a network TypeError', async () => {
    setNavigatorOnline(true);
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    const fare = await calculateAutoFare({ distanceKm: 2.5 });
    expect(fare.totalEstimatedFareInr).toBe(50);

    const stations = await fetchStations();
    expect(stations.totalStations).toBe(23);
  });

  it('rejects Gemini AI and multimodal endpoints explicitly with Unavailable offline', async () => {
    await expect(queryAssistant({ query: 'Where is Shivaji Nagar?' })).rejects.toThrow(
      /Unavailable offline/i,
    );

    const imgFile = new File(['bytes'], 'plate.png', { type: 'image/png' });
    await expect(analyzeImage(imgFile)).rejects.toThrow(/Unavailable offline/i);

    const audioBlob = new Blob(['audio'], { type: 'audio/webm' });
    await expect(analyzeAudio(audioBlob)).rejects.toThrow(/Unavailable offline/i);
  });
});

describe('Offline Mode UI banners', () => {
  beforeEach(() => {
    setNavigatorOnline(false);
  });

  afterEach(() => {
    setNavigatorOnline(true);
    vi.restoreAllMocks();
  });

  it('renders Offline Mode — Using cached verified data across Station, Interchange, Shuttle, and Auto Fare views', async () => {
    render(<StationExplorer />);
    expect(
      await screen.findByText('Offline Mode — Using cached verified data'),
    ).toBeInTheDocument();
    expect(await screen.findByText('Maan (Megapolis Circle)')).toBeInTheDocument();

    const { unmount: unmountInterchange } = render(
      <LanguageProvider initialLanguage="en">
        <InterchangeNavigator />
      </LanguageProvider>,
    );
    expect(
      screen.getAllByText('Offline Mode — Using cached verified data').length,
    ).toBeGreaterThanOrEqual(2);
    expect(await screen.findByText('Exit Pink Line Paid Area')).toBeInTheDocument();
    unmountInterchange();

    const { unmount: unmountShuttles } = render(<ShuttleDiscovery />);
    expect(await screen.findByRole('heading', { name: 'Route 41' })).toBeInTheDocument();
    unmountShuttles();

    render(<AutoFareShield />);
    fireEvent.change(screen.getByLabelText('Distance (km)'), {
      target: { value: '3.5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Check Official Fare' }));
    expect(await screen.findByTestId('estimated-fare-value')).toHaveTextContent('₹70');
  });

  it('explicitly labels Snap + Speak multimodal controls as Unavailable offline', () => {
    render(<SnapSpeakPanel onApplyConfirmed={vi.fn()} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Unavailable offline');
  });
});
