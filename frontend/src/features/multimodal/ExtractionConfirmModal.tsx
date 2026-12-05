import { useEffect, useId, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import type { AnalyzeTarget, ExtractedMultimodalFields } from '@/api/analyze';
import { AlertBanner, Button, Card, Input } from '@/components/ui';

export interface ConfirmedExtractionPayload {
  plateNumber?: string;
  meterFareInr?: number;
  stationName?: string;
  transcript?: string;
  target: AnalyzeTarget;
}

export interface ExtractionConfirmModalProps {
  isOpen: boolean;
  sourceType: 'image' | 'audio';
  extracted: ExtractedMultimodalFields;
  suggestedTarget: AnalyzeTarget;
  onConfirm: (payload: ConfirmedExtractionPayload) => void;
  onCancel: () => void;
}

const TARGET_OPTIONS: readonly { value: AnalyzeTarget; label: string }[] = [
  { value: 'auto_fare', label: 'Auto Fare Shield' },
  { value: 'station_search', label: 'Station Search' },
  { value: 'complaint_draft', label: 'Complaint Draft' },
] as const;

/**
 * Mandatory user confirmation and editing step for OCR/voice extracted values.
 * Extracted values are never applied until the user explicitly confirms.
 */
export function ExtractionConfirmModal({
  isOpen,
  sourceType,
  extracted,
  suggestedTarget,
  onConfirm,
  onCancel,
}: ExtractionConfirmModalProps) {
  const titleId = useId();
  const targetSelectId = useId();

  const [plateNumber, setPlateNumber] = useState(extracted.plateNumber ?? '');
  const [meterFare, setMeterFare] = useState(
    extracted.meterFareInr !== undefined ? String(extracted.meterFareInr) : '',
  );
  const [stationName, setStationName] = useState(extracted.stationName ?? '');
  const [transcript, setTranscript] = useState(extracted.transcript ?? '');
  const [target, setTarget] = useState<AnalyzeTarget>(suggestedTarget);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setPlateNumber(extracted.plateNumber ?? '');
    setMeterFare(extracted.meterFareInr !== undefined ? String(extracted.meterFareInr) : '');
    setStationName(extracted.stationName ?? '');
    setTranscript(extracted.transcript ?? '');
    setTarget(suggestedTarget);
    setFormError(null);
  }, [extracted, suggestedTarget]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedPlate = plateNumber.trim();
    const trimmedStation = stationName.trim();
    const trimmedTranscript = transcript.trim();
    const trimmedFare = meterFare.trim();

    let parsedFare: number | undefined;
    if (trimmedFare.length > 0) {
      const numericFare = Number(trimmedFare);
      if (!Number.isFinite(numericFare) || numericFare < 0) {
        setFormError('Meter fare must be a valid non-negative number.');
        return;
      }
      parsedFare = numericFare;
    }

    if (!trimmedPlate && parsedFare === undefined && !trimmedStation && !trimmedTranscript) {
      setFormError('Enter or confirm at least one extracted value before applying.');
      return;
    }

    setFormError(null);
    onConfirm({
      ...(trimmedPlate ? { plateNumber: trimmedPlate } : {}),
      ...(parsedFare !== undefined ? { meterFareInr: parsedFare } : {}),
      ...(trimmedStation ? { stationName: trimmedStation } : {}),
      ...(trimmedTranscript ? { transcript: trimmedTranscript } : {}),
      target,
    });
  };

  return (
    <Card
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tone="purple"
      className="flex flex-col gap-4 border-2 border-metro-purple/40"
      padding="md"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 id={titleId} className="text-base font-bold text-slate-900">
            Confirm Extracted {sourceType === 'image' ? 'Photo' : 'Voice'} Details
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            Review and edit recognized values below before applying them.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Discard extracted values"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-control text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-metro-purple"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <AlertBanner tone="warning" title="Verification required">
        Recognition may misread noisy signs, meters, or faded number plates. Nothing is applied
        until you confirm.
      </AlertBanner>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          label="Auto Plate Number"
          value={plateNumber}
          onChange={(e) => setPlateNumber(e.target.value)}
          placeholder="e.g. MH-12-AB-1234"
        />

        <Input
          label="Meter / Quoted Fare (INR)"
          type="number"
          min="0"
          step="1"
          value={meterFare}
          onChange={(e) => setMeterFare(e.target.value)}
          placeholder="e.g. 120"
        />

        <Input
          label="Station Name"
          value={stationName}
          onChange={(e) => setStationName(e.target.value)}
          placeholder="e.g. Wakad Chowk"
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor={targetSelectId} className="text-sm font-semibold text-slate-900">
            Apply To
          </label>
          <select
            id={targetSelectId}
            value={target}
            onChange={(e) => setTarget(e.target.value as AnalyzeTarget)}
            className="min-h-[44px] w-full rounded-control border border-slate-300 bg-surface-card px-3.5 py-2.5 text-base text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-metro-purple"
          >
            {TARGET_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <Input
            label="Recognized Query / Notes"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Recognized text or voice transcript"
          />
        </div>

        {formError ? (
          <div className="sm:col-span-2">
            <AlertBanner tone="error" title="Check values">
              {formError}
            </AlertBanner>
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2 pt-1 sm:col-span-2">
          <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Confirm &amp; Apply</span>
            </span>
          </Button>
        </div>
      </form>
    </Card>
  );
}
