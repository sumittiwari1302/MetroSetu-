import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnalyzeResponse } from '@/api/analyze';
import { ImageCaptureControl } from '@/features/multimodal/ImageCaptureControl';
import { VoiceInputControl } from '@/features/multimodal/VoiceInputControl';
import { ExtractionConfirmModal } from '@/features/multimodal/ExtractionConfirmModal';
import { SnapSpeakPanel } from '@/features/multimodal/SnapSpeakPanel';

describe('ImageCaptureControl', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: vi.fn(() => 'blob:mock-preview'),
        revokeObjectURL: vi.fn(),
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('rejects unsupported file types and oversized images with accessible error messages', () => {
    const onAnalyzeImage = vi.fn();
    render(<ImageCaptureControl onAnalyzeImage={onAnalyzeImage} />);

    const input = screen.getByLabelText(
      'Capture or upload photo of station sign, auto meter, or number plate',
    ) as HTMLInputElement;

    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [badFile] } });
    expect(screen.getByRole('alert')).toHaveTextContent(/Unsupported file type/i);

    const bigBytes = new Uint8Array(5 * 1024 * 1024 + 10);
    const oversizedFile = new File([bigBytes], 'huge.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [oversizedFile] } });
    expect(screen.getByRole('alert')).toHaveTextContent(/5 MB size limit/i);
    expect(onAnalyzeImage).not.toHaveBeenCalled();
  });

  it('renders image preview for valid photo and triggers analysis only when clicked', () => {
    const onAnalyzeImage = vi.fn();
    render(<ImageCaptureControl onAnalyzeImage={onAnalyzeImage} />);

    const input = screen.getByLabelText(
      'Capture or upload photo of station sign, auto meter, or number plate',
    ) as HTMLInputElement;
    const validFile = new File(['img-bytes'], 'meter.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [validFile] } });

    expect(screen.getByAltText('Preview of meter.png')).toBeInTheDocument();
    expect(onAnalyzeImage).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Analyze Photo/i }));
    expect(onAnalyzeImage).toHaveBeenCalledWith(validFile);
  });
});

describe('VoiceInputControl', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows clear fallback message when microphone is unavailable', () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: undefined,
      configurable: true,
    });

    render(<VoiceInputControl onAudioCaptured={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Start voice recording/i }));

    expect(
      screen.getByText(/Voice recording is unavailable in this browser/i),
    ).toBeInTheDocument();
  });

  it('shows permission-denied fallback message when getUserMedia rejects with NotAllowedError', async () => {
    const deniedError = new Error('Permission denied');
    deniedError.name = 'NotAllowedError';

    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: vi.fn().mockRejectedValue(deniedError),
      },
      configurable: true,
    });

    vi.stubGlobal('MediaRecorder', vi.fn());

    render(<VoiceInputControl onAudioCaptured={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Start voice recording/i }));

    await waitFor(() => {
      expect(screen.getByText(/Microphone permission was denied/i)).toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });
});

describe('ExtractionConfirmModal & SnapSpeakPanel', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('allows editing extracted values and never applies without explicit confirmation', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ExtractionConfirmModal
        isOpen
        sourceType="image"
        extracted={{
          plateNumber: 'MH-12-AB-1234',
          meterFareInr: 120,
          stationName: 'Wakad Chowk',
        }}
        suggestedTarget="auto_fare"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(onConfirm).not.toHaveBeenCalled();

    const plateInput = screen.getByLabelText('Auto Plate Number');
    fireEvent.change(plateInput, { target: { value: 'MH-12-XY-9999' } });

    const fareInput = screen.getByLabelText('Meter / Quoted Fare (INR)');
    fireEvent.change(fareInput, { target: { value: '150' } });

    fireEvent.click(screen.getByRole('button', { name: /Confirm & Apply/i }));

    expect(onConfirm).toHaveBeenCalledWith({
      plateNumber: 'MH-12-XY-9999',
      meterFareInr: 150,
      stationName: 'Wakad Chowk',
      target: 'auto_fare',
    });
  });

  it('opens confirmation modal after photo analysis and discards on cancel', async () => {
    const mockResponse: AnalyzeResponse = {
      sourceType: 'image',
      extracted: {
        stationName: 'Balewadi Phata',
      },
      suggestedTarget: 'station_search',
      requiresConfirmation: true,
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(mockResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: vi.fn(() => 'blob:mock-preview'),
        revokeObjectURL: vi.fn(),
      }),
    );

    const onApplyConfirmed = vi.fn();
    render(<SnapSpeakPanel onApplyConfirmed={onApplyConfirmed} />);

    const input = screen.getByLabelText(
      'Capture or upload photo of station sign, auto meter, or number plate',
    ) as HTMLInputElement;
    const validFile = new File(['img-bytes'], 'sign.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [validFile] } });
    fireEvent.click(screen.getByRole('button', { name: /Analyze Photo/i }));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    expect(onApplyConfirmed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onApplyConfirmed).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
    vi.unstubAllGlobals();
  });
});
