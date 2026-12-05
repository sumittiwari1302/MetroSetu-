import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoFareResult } from '@shared/types';
import { AutoFareShield } from '@/features/fare/AutoFareShield';
import * as fareApi from '@/api/fare';

const OVERCHARGED_RESULT: AutoFareResult = {
  distanceKm: 3.5,
  baseFareInr: 25,
  additionalDistanceKm: 2,
  distanceFareInr: 45,
  nightSurchargeInr: 0,
  luggageFeeInr: 0,
  totalEstimatedFareInr: 70,
  comparison: {
    quotedFareInr: 120,
    differenceInr: 50,
    overchargePercentage: 71.43,
    isOvercharged: true,
  },
  currency: 'INR',
  isNight: false,
  luggageItems: 0,
  tariff: {
    effectiveFrom: '2025-01-01',
    source: 'Pune RTA Official Auto-Rickshaw Tariff',
    nightWindow: '12:00 AM – 5:00 AM',
  },
  disclaimer:
    'Estimated official meter fare based on Pune RTA tariff rules; actual metered fare may vary slightly with waiting time.',
};

const FAIR_RESULT: AutoFareResult = {
  ...OVERCHARGED_RESULT,
  comparison: {
    quotedFareInr: 65,
    differenceInr: -5,
    overchargePercentage: -7.14,
    isOvercharged: false,
  },
};

describe('AutoFareShield', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('submits 3.5 km and ₹120, displays ₹70 breakdown, +₹50 overcharge alert, disclaimer, and Draft RTO Complaint action', async () => {
    const calcSpy = vi
      .spyOn(fareApi, 'calculateAutoFare')
      .mockResolvedValue(OVERCHARGED_RESULT);
    const onDraftComplaint = vi.fn();

    render(<AutoFareShield onDraftComplaint={onDraftComplaint} />);

    fireEvent.change(screen.getByLabelText('Distance (km)'), {
      target: { value: '3.5' },
    });
    fireEvent.change(screen.getByLabelText("Driver's Quoted Fare (₹)"), {
      target: { value: '120' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Check Official Fare' }));

    expect(await screen.findByTestId('estimated-fare-value')).toHaveTextContent('₹70');
    expect(screen.getByTestId('quoted-fare-value')).toHaveTextContent('₹120');
    expect(screen.getByText('Overcharged by +₹50')).toBeInTheDocument();
    expect(screen.getByText('Base fare (first 1.5 km)')).toBeInTheDocument();
    expect(screen.getByText('Extra distance (2 km)')).toBeInTheDocument();
    expect(screen.getByText(/Night surcharge/i)).toBeInTheDocument();
    expect(screen.getByText(/Large luggage \(0 items\)/i)).toBeInTheDocument();
    expect(screen.getByTestId('tariff-disclaimer')).toHaveTextContent(
      'Pune RTA tariff rules'
    );

    const draftButton = screen.getByRole('button', {
      name: /Draft RTO Complaint/i,
    });
    fireEvent.click(draftButton);
    expect(onDraftComplaint).toHaveBeenCalledWith(OVERCHARGED_RESULT);

    expect(calcSpy).toHaveBeenCalledWith({
      distanceKm: 3.5,
      quotedFareInr: 120,
      isNight: false,
      luggageItems: 0,
    });
  });

  it('renders Fair Quote badge without Draft RTO Complaint button when quote is fair', async () => {
    vi.spyOn(fareApi, 'calculateAutoFare').mockResolvedValue(FAIR_RESULT);

    render(<AutoFareShield />);

    fireEvent.change(screen.getByLabelText('Distance (km)'), {
      target: { value: '3.5' },
    });
    fireEvent.change(screen.getByLabelText("Driver's Quoted Fare (₹)"), {
      target: { value: '65' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Check Official Fare' }));

    expect(await screen.findByText('Fair Quote')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Draft RTO Complaint/i })
    ).not.toBeInTheDocument();
  });

  it('validates invalid distance and negative quoted fare without calling API', () => {
    const calcSpy = vi.spyOn(fareApi, 'calculateAutoFare');

    render(<AutoFareShield />);

    fireEvent.change(screen.getByLabelText('Distance (km)'), {
      target: { value: '0' },
    });
    fireEvent.change(screen.getByLabelText("Driver's Quoted Fare (₹)"), {
      target: { value: '-10' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Check Official Fare' }));

    expect(
      screen.getByText('Enter a valid trip distance greater than 0 km.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Quoted fare must be ₹0 or greater.')
    ).toBeInTheDocument();
    expect(calcSpy).not.toHaveBeenCalled();
  });

  it('passes night-hours toggle and luggage count, and handles API errors with retry', async () => {
    const calcSpy = vi
      .spyOn(fareApi, 'calculateAutoFare')
      .mockRejectedValueOnce(new Error('Fare service unavailable'))
      .mockResolvedValueOnce(OVERCHARGED_RESULT);

    render(<AutoFareShield />);

    fireEvent.change(screen.getByLabelText('Distance (km)'), {
      target: { value: '3.5' },
    });
    fireEvent.change(screen.getByLabelText('Large Luggage Count'), {
      target: { value: '2' },
    });
    fireEvent.click(screen.getByLabelText(/Night hours/i));
    fireEvent.click(screen.getByRole('button', { name: 'Check Official Fare' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Fare calculation failed');
    expect(alert).toHaveTextContent('Fare service unavailable');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      expect(screen.getByTestId('estimated-fare-value')).toHaveTextContent('₹70');
    });
    expect(calcSpy).toHaveBeenNthCalledWith(1, {
      distanceKm: 3.5,
      isNight: true,
      luggageItems: 2,
    });
    expect(calcSpy).toHaveBeenCalledTimes(2);
  });
});
