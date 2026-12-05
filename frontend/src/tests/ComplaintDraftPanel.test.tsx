import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoFareResult, ComplaintDraftResponse } from '@shared/types';
import { ComplaintDraftPanel } from '@/features/complaints/ComplaintDraftPanel';
import * as complaintsApi from '@/api/complaints';

const MOCK_FARE_RESULT: AutoFareResult = {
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
  disclaimer: 'Estimated official meter fare based on Pune RTA tariff rules.',
};

const EN_DRAFT: ComplaintDraftResponse = {
  authority: 'Pune Regional Transport Office (RTO)',
  language: 'en',
  subject: 'Complaint regarding Auto-Rickshaw Overcharging',
  body: 'Official Estimated Fare: ₹70\nQuoted Fare: ₹120',
  fullText: 'Official Estimated Fare: ₹70\nQuoted Fare: ₹120',
  generatedAt: '2026-12-05T12:30:00.000Z',
};

const MR_DRAFT: ComplaintDraftResponse = {
  authority: 'प्रादेशिक परिवहन कार्यालय (RTO), पुणे',
  language: 'mr',
  subject: 'ऑटो रिक्षा जास्त भाडे आकारणीबाबत तक्रार',
  body: 'अधिकृत अंदाजित भाडे: ₹70\nचालकाने मागितलेले भाडे: ₹120',
  fullText: 'अधिकृत अंदाजित भाडे: ₹70\nचालकाने मागितलेले भाडे: ₹120',
  generatedAt: '2026-12-05T12:30:00.000Z',
};

describe('ComplaintDraftPanel', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('generates EN and MR drafts and lets user edit, copy, and explicitly share on WhatsApp', async () => {
    const draftSpy = vi
      .spyOn(complaintsApi, 'createComplaintDraft')
      .mockResolvedValueOnce(EN_DRAFT)
      .mockResolvedValueOnce(MR_DRAFT);

    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    render(<ComplaintDraftPanel initialFareResult={MOCK_FARE_RESULT} />);

    const textarea = (await screen.findByLabelText(
      'Complaint Draft (Editable)'
    )) as HTMLTextAreaElement;

    await waitFor(() => {
      expect(textarea.value).toContain('Quoted Fare: ₹120');
    });

    // Never auto-opens WhatsApp on load
    expect(openSpy).not.toHaveBeenCalled();

    // Switch to Marathi
    fireEvent.click(screen.getByRole('button', { name: 'मराठी (MR)' }));
    await waitFor(() => {
      expect(textarea.value).toContain('अधिकृत अंदाजित भाडे: ₹70');
    });
    expect(draftSpy).toHaveBeenCalledTimes(2);

    // Edit draft text
    const editedText = `${textarea.value}\nConfirmed Plate: MH 12 AB 1234`;
    fireEvent.change(textarea, { target: { value: editedText } });

    // Copy edited draft
    fireEvent.click(screen.getByRole('button', { name: /Copy Draft/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(editedText);
    });
    expect(screen.getByText('Copied!')).toBeInTheDocument();

    // Explicit WhatsApp share
    fireEvent.click(screen.getByRole('button', { name: /Share on WhatsApp/i }));
    expect(openSpy).toHaveBeenCalledWith(
      `https://wa.me/?text=${encodeURIComponent(editedText)}`,
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('renders graceful error state and allows retrying on API failure', async () => {
    const draftSpy = vi
      .spyOn(complaintsApi, 'createComplaintDraft')
      .mockRejectedValueOnce(new Error('Draft service unavailable'))
      .mockResolvedValueOnce(EN_DRAFT);

    render(<ComplaintDraftPanel initialFareResult={MOCK_FARE_RESULT} />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not generate complaint draft');
    expect(alert).toHaveTextContent('Draft service unavailable');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => {
      const textarea = screen.getByLabelText(
        'Complaint Draft (Editable)'
      ) as HTMLTextAreaElement;
      expect(textarea.value).toContain('Quoted Fare: ₹120');
    });
    expect(draftSpy).toHaveBeenCalledTimes(2);
  });
});
