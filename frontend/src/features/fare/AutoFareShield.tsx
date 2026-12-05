import { useState, type FormEvent } from 'react';
import { IndianRupee, Moon, Route } from 'lucide-react';
import type { AutoFareResult, FareCalculateRequest } from '@shared/types';
import { calculateAutoFare } from '@/api/fare';
import { useOnlineStatus } from '@/components/layout/OnlineStatusBadge';
import {
  AlertBanner,
  Button,
  Card,
  ErrorState,
  Input,
} from '@/components/ui';
import { FareBreakdownCard } from './FareBreakdownCard';

interface FormErrors {
  distanceKm?: string;
  quotedFareInr?: string;
  luggageItems?: string;
}

export interface AutoFareShieldProps {
  onDraftComplaint?: (result: AutoFareResult) => void;
}

export function AutoFareShield({ onDraftComplaint }: AutoFareShieldProps) {
  const isOnline = useOnlineStatus();
  const [distanceInput, setDistanceInput] = useState<string>('');
  const [quotedFareInput, setQuotedFareInput] = useState<string>('');
  const [isNight, setIsNight] = useState<boolean>(false);
  const [luggageInput, setLuggageInput] = useState<string>('0');

  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<AutoFareResult | null>(null);
  const [complaintNotice, setComplaintNotice] = useState<string | null>(null);

  const validateAndBuildRequest = (): FareCalculateRequest | null => {
    const errors: FormErrors = {};

    const distance = Number(distanceInput);
    if (!distanceInput.trim() || Number.isNaN(distance) || distance <= 0) {
      errors.distanceKm = 'Enter a valid trip distance greater than 0 km.';
    } else if (distance > 200) {
      errors.distanceKm = 'Trip distance cannot exceed 200 km.';
    }

    let quotedFareInr: number | undefined;
    if (quotedFareInput.trim() !== '') {
      const parsedQuote = Number(quotedFareInput);
      if (Number.isNaN(parsedQuote) || parsedQuote < 0) {
        errors.quotedFareInr = 'Quoted fare must be ₹0 or greater.';
      } else {
        quotedFareInr = parsedQuote;
      }
    }

    const luggage = luggageInput.trim() === '' ? 0 : Number(luggageInput);
    if (
      Number.isNaN(luggage) ||
      !Number.isInteger(luggage) ||
      luggage < 0 ||
      luggage > 20
    ) {
      errors.luggageItems = 'Large luggage count must be a whole number (0–20).';
    }

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      return null;
    }

    return {
      distanceKm: distance,
      ...(quotedFareInr !== undefined ? { quotedFareInr } : {}),
      isNight,
      luggageItems: luggage,
    };
  };

  const submitFareCheck = async () => {
    const payload = validateAndBuildRequest();
    if (!payload) return;

    setIsSubmitting(true);
    setApiError(null);
    setComplaintNotice(null);

    try {
      const response = await calculateAutoFare(payload);
      setResult(response);
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : 'Unable to calculate auto-rickshaw fare.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitFareCheck();
  };

  const handleDraftComplaint = (fareResult: AutoFareResult) => {
    if (onDraftComplaint) {
      onDraftComplaint(fareResult);
      return;
    }
    setComplaintNotice(
      `RTO complaint context prepared: ${fareResult.distanceKm} km trip, quoted ₹${fareResult.comparison?.quotedFareInr ?? 0} vs. estimated ₹${fareResult.totalEstimatedFareInr}.`
    );
  };

  return (
    <section aria-labelledby="auto-fare-heading" className="w-full space-y-4">
      <div>
        <h2
          id="auto-fare-heading"
          className="text-xl font-semibold tracking-tight text-slate-900"
        >
          Auto Fare Shield
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Compare an auto-rickshaw driver&apos;s quote against deterministic Pune RTA tariff rules.
        </p>
      </div>

      {!isOnline && (
        <AlertBanner tone="warning" role="status" title="Offline Mode — Using cached verified data">
          Calculating official auto-rickshaw fares locally using the cached Pune RTA tariff.
        </AlertBanner>
      )}

      <Card tone="default" padding="lg">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              id="fare-distance-km"
              type="number"
              step="0.1"
              min="0.1"
              max="200"
              label="Distance (km)"
              placeholder="e.g. 3.5"
              leadingIcon={<Route className="h-4 w-4" />}
              value={distanceInput}
              onChange={(event) => setDistanceInput(event.target.value)}
              error={formErrors.distanceKm}
              required
            />

            <Input
              id="fare-quoted-inr"
              type="number"
              step="1"
              min="0"
              label="Driver's Quoted Fare (₹)"
              placeholder="e.g. 120"
              leadingIcon={<IndianRupee className="h-4 w-4" />}
              value={quotedFareInput}
              onChange={(event) => setQuotedFareInput(event.target.value)}
              error={formErrors.quotedFareInr}
              helperText="Optional — leave blank for official fare estimate only."
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
            <Input
              id="fare-luggage-count"
              type="number"
              step="1"
              min="0"
              max="20"
              label="Large Luggage Count"
              value={luggageInput}
              onChange={(event) => setLuggageInput(event.target.value)}
              error={formErrors.luggageItems}
            />

            <label
              htmlFor="fare-night-toggle"
              className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-control border border-slate-300 bg-surface-card px-3.5 py-2.5 text-sm font-medium text-slate-900"
            >
              <input
                id="fare-night-toggle"
                type="checkbox"
                checked={isNight}
                onChange={(event) => setIsNight(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-metro-pink focus:ring-metro-purple"
              />
              <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span>Night hours (12 AM – 5 AM)</span>
            </label>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting ? 'Calculating...' : 'Check Official Fare'}
            </Button>
          </div>
        </form>
      </Card>

      {apiError && (
        <ErrorState
          title="Fare calculation failed"
          message={apiError}
          onRetry={() => void submitFareCheck()}
        />
      )}

      {complaintNotice && (
        <AlertBanner tone="info" title="RTO Complaint Draft Ready">
          {complaintNotice}
        </AlertBanner>
      )}

      {result && (
        <FareBreakdownCard
          result={result}
          onDraftComplaint={handleDraftComplaint}
        />
      )}
    </section>
  );
}
