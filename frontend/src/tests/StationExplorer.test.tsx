import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StationsDatasetResponse } from '@shared/types';
import { StationExplorer } from '@/features/stations/StationExplorer';
import * as stationsApi from '@/api/stations';

const MOCK_DATASET: StationsDatasetResponse = {
  line: 'pink',
  lineName: 'Pune Metro Line 3 (Pink Line)',
  corridor: 'Hinjawadi Phase II – Civil Court',
  isLiveTelemetry: false,
  disclaimer: 'Verified static dataset, not live train tracking.',
  lastVerifiedAt: '2026-12-01T09:30:00+05:30',
  source: 'Pune Metro official notification',
  count: 3,
  totalStations: 3,
  stations: [
    {
      id: 'pmr-01',
      code: 'PMR-01',
      sequence: 1,
      names: {
        en: 'Hinjawadi Phase II',
        mr: 'हिंजवडी फेज २',
        hi: 'हिंजवडी फेज 2',
      },
      status: 'operational',
      isInterchange: false,
      interchangeLines: [],
      verifiedAlternativeNotes: null,
      lastVerifiedAt: '2026-12-01T09:30:00+05:30',
      source: 'Pune Metro official notification',
    },
    {
      id: 'pmr-08',
      code: 'PMR-08',
      sequence: 2,
      names: {
        en: 'Balewadi Stadium',
        mr: 'बालेवाडी स्टेडियम',
        hi: 'बालेवाड़ी स्टेडियम',
      },
      status: 'skipped',
      isInterchange: false,
      interchangeLines: [],
      verifiedAlternativeNotes: 'Use Wakad Chowk or Baner Gaon as verified alternatives.',
      lastVerifiedAt: '2026-12-01T09:30:00+05:30',
      source: 'Pune Metro official notification',
    },
    {
      id: 'pmr-15',
      code: 'PMR-15',
      sequence: 3,
      names: {
        en: 'Shivajinagar',
        mr: 'शिवाजीनगर',
        hi: 'शिवाजीनगर',
      },
      status: 'skipped',
      isInterchange: true,
      interchangeLines: ['purple'],
      verifiedAlternativeNotes: null,
      lastVerifiedAt: '2026-12-01T09:30:00+05:30',
      source: 'Pune Metro official notification',
    },
  ],
};

describe('StationExplorer', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders station list with accessible status labels and lastVerifiedAt info', async () => {
    vi.spyOn(stationsApi, 'fetchStations').mockResolvedValue(MOCK_DATASET);

    render(<StationExplorer />);

    expect(await screen.findByText('Hinjawadi Phase II')).toBeInTheDocument();
    expect(screen.getByText('Balewadi Stadium')).toBeInTheDocument();
    expect(screen.getByText('Operational')).toBeInTheDocument();
    expect(screen.getAllByText('Skipped / Non-Operational')).toHaveLength(2);
    expect(screen.getByTestId('last-verified-label')).toHaveTextContent(
      'Verified static info (not live tracking)'
    );
  });

  it('filters stations across English, Marathi, and Hindi names and shows empty state', async () => {
    vi.spyOn(stationsApi, 'fetchStations').mockResolvedValue(MOCK_DATASET);

    render(<StationExplorer />);
    await screen.findByText('Hinjawadi Phase II');

    const searchInput = screen.getByLabelText('Search Pink Line stations');

    // English search
    fireEvent.change(searchInput, { target: { value: 'balewadi' } });
    expect(screen.getByText('Balewadi Stadium')).toBeInTheDocument();
    expect(screen.queryByText('Hinjawadi Phase II')).not.toBeInTheDocument();

    // Marathi search
    fireEvent.change(searchInput, { target: { value: 'हिंजवडी फेज २' } });
    expect(screen.getByText('Hinjawadi Phase II')).toBeInTheDocument();
    expect(screen.queryByText('Balewadi Stadium')).not.toBeInTheDocument();

    // Hindi search
    fireEvent.change(searchInput, { target: { value: 'बालेवाड़ी' } });
    expect(screen.getByText('Balewadi Stadium')).toBeInTheDocument();

    // Empty search state + clear search
    fireEvent.change(searchInput, { target: { value: 'NonExistentStation' } });
    expect(screen.getByText('No matching stations found')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByText('Hinjawadi Phase II')).toBeInTheDocument();
  });

  it('displays skipped-station warning with verified alternatives or explicit fallback message', async () => {
    vi.spyOn(stationsApi, 'fetchStations').mockResolvedValue(MOCK_DATASET);

    render(<StationExplorer />);
    await screen.findByText('Balewadi Stadium');

    // Skipped station with verified alternatives
    fireEvent.click(screen.getByRole('button', { name: /Balewadi Stadium/i }));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(
      'Skipped Station Warning: Balewadi Stadium (PMR-08) is currently non-operational.'
    );
    expect(alert).toHaveTextContent(
      'Use Wakad Chowk or Baner Gaon as verified alternatives.'
    );

    // Skipped station without verified alternatives
    fireEvent.click(screen.getByRole('button', { name: /Shivajinagar/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No verified alternative stop is listed for this station.'
    );
  });

  it('renders graceful error state and allows retrying on API failure', async () => {
    const fetchSpy = vi
      .spyOn(stationsApi, 'fetchStations')
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce(MOCK_DATASET);

    render(<StationExplorer />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load station statuses');
    expect(alert).toHaveTextContent('Network error');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(screen.getByText('Hinjawadi Phase II')).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
