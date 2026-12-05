import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShuttleMatchResponse, ShuttleRouteRecord } from '@/api/shuttles';
import { ShuttleCard } from '@/features/shuttles/ShuttleCard';
import { ShuttleDiscovery } from '@/features/shuttles/ShuttleDiscovery';

const SAMPLE_ROUTES: ShuttleRouteRecord[] = [
  {
    id: 'pmpml-41',
    routeNumber: '41',
    metroStation: 'TCS Maan Metro Station',
    origin: 'TCS Maan Metro Station',
    destination: 'Hinjawadi Phase 3 (Megapolis)',
    viaStops: ['TCS Maan', 'Wipro Circle', 'Infosys Phase 2', 'Megapolis Circle'],
    boardingPoint: 'Unavailable (exact bay not verified)',
    fareNote: 'Standard PMPML feeder tariff; verify fare at boarding',
    liveEtaStatus: 'unavailable',
    dataType: 'verified_static',
  },
  {
    id: 'pmpml-56',
    routeNumber: '56',
    metroStation: 'Wakad Chowk Metro Station',
    origin: 'Wakad Chowk Metro Station',
    destination: 'Akurdi Railway Station',
    viaStops: ['Wakad Chowk', 'Dange Chowk', 'Bijli Nagar', 'Akurdi Railway Station'],
    boardingPoint: 'Unavailable (exact bay not verified)',
    fareNote: 'Standard PMPML feeder tariff; verify fare at boarding',
    liveEtaStatus: 'unavailable',
    dataType: 'verified_static',
  },
];

function mockShuttlesApi() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input));
    const destination = url.searchParams.get('destination')?.toLowerCase() ?? '';
    const station = url.searchParams.get('station')?.toLowerCase() ?? '';

    const filtered = SAMPLE_ROUTES.filter((route) => {
      if (
        station &&
        !route.metroStation.toLowerCase().includes(station) &&
        !route.origin.toLowerCase().includes(station)
      ) {
        return false;
      }
      if (destination) {
        const searchable = [route.routeNumber, route.destination, route.origin, ...route.viaStops];
        if (!searchable.some((field) => field.toLowerCase().includes(destination))) {
          return false;
        }
      }
      return true;
    });

    const payload: ShuttleMatchResponse = {
      routes: filtered,
      total: filtered.length,
      filters: {
        destination: destination || null,
        station: station || null,
      },
      dataType: 'verified_static',
      liveTimingAvailable: false,
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('ShuttleCard', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders route number, origin/destination, via stops, boarding info, and static route badge', () => {
    render(<ShuttleCard route={SAMPLE_ROUTES[1]} />);

    expect(screen.getByRole('heading', { name: 'Route 56' })).toBeInTheDocument();
    expect(screen.getByText('Verified Static Route (Schedules may vary)')).toBeInTheDocument();
    expect(screen.getAllByText('Wakad Chowk Metro Station').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Akurdi Railway Station').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Dange Chowk')).toBeInTheDocument();
    expect(screen.getByText(/Unavailable \(exact bay not verified\)/)).toBeInTheDocument();
    expect(screen.getByText(/Live bus ETA unavailable/i)).toBeInTheDocument();
  });
});

describe('ShuttleDiscovery', () => {
  let fetchSpy: ReturnType<typeof mockShuttlesApi>;

  beforeEach(() => {
    fetchSpy = mockShuttlesApi();
  });

  afterEach(() => {
    cleanup();
    fetchSpy.mockRestore();
  });

  it('filters routes by destination search input and hub quick-filter chips', async () => {
    render(<ShuttleDiscovery />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Route 41' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Route 56' })).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText('Destination, stop, or route number');
    fireEvent.change(searchInput, { target: { value: 'Akurdi' } });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Route 56' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Route 41' })).not.toBeInTheDocument();
    });

    fireEvent.change(searchInput, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'TCS Maan' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Route 41' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Route 56' })).not.toBeInTheDocument();
    });
  });

  it('renders no-match empty state suggesting Auto Fare Shield fallback', async () => {
    const onFallbackToAutoFare = vi.fn();
    render(<ShuttleDiscovery onFallbackToAutoFare={onFallbackToAutoFare} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Route 41' })).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText('Destination, stop, or route number');
    fireEvent.change(searchInput, { target: { value: 'Kothrud' } });

    await waitFor(() => {
      expect(
        screen.getByText('No verified PMPML shuttle found for this search'),
      ).toBeInTheDocument();
    });

    expect(screen.getAllByText(/Auto Fare Shield/i).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: /Check Auto Fare Shield/i }));
    expect(onFallbackToAutoFare).toHaveBeenCalledWith('Kothrud');
  });
});
