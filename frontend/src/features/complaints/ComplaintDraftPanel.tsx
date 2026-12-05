import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, X } from 'lucide-react';
import type {
  AutoFareResult,
  ComplaintDraftCategory,
  ComplaintDraftRequest,
  ComplaintLanguage,
} from '@shared/types';
import { createComplaintDraft } from '@/api/complaints';
import { enqueue, isNetworkFailure } from '@/lib/offlineQueue';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
} from '@/components/ui';

export interface ComplaintDraftPanelProps {
  initialFareResult?: AutoFareResult | null;
  onClose?: () => void;
}

export function ComplaintDraftPanel({
  initialFareResult,
  onClose,
}: ComplaintDraftPanelProps) {
  const [category, setCategory] = useState<ComplaintDraftCategory>('auto_fare');
  const [language, setLanguage] = useState<ComplaintLanguage>('en');
  const [vehiclePlate, setVehiclePlate] = useState<string>('');
  const [routeNumber, setRouteNumber] = useState<string>('');
  const [incidentLocation, setIncidentLocation] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [draftText, setDraftText] = useState<string>('');
  const [authority, setAuthority] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const generateDraft = useCallback(
    async (
      targetLanguage: ComplaintLanguage,
      targetCategory: ComplaintDraftCategory,
      signal?: AbortSignal
    ) => {
      setIsGenerating(true);
      setErrorMessage(null);
      setCopied(false);

      const payload: ComplaintDraftRequest = {
        category: targetCategory,
        language: targetLanguage,
        ...(targetCategory === 'auto_fare'
          ? {
              quotedFareInr: initialFareResult?.comparison?.quotedFareInr ?? 0,
              estimatedFareInr: initialFareResult?.totalEstimatedFareInr ?? 0,
              ...(initialFareResult?.distanceKm !== undefined
                ? { distanceKm: initialFareResult.distanceKm }
                : {}),
            }
          : {}),
        ...(vehiclePlate.trim() ? { vehiclePlate: vehiclePlate.trim() } : {}),
        ...(targetCategory === 'shuttle_service' && routeNumber.trim()
          ? { routeNumber: routeNumber.trim() }
          : {}),
        ...(incidentLocation.trim()
          ? { incidentLocation: incidentLocation.trim() }
          : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      };

      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          await enqueue(
            'complaint_draft',
            payload,
            `${targetCategory === 'auto_fare' ? 'RTO' : 'PMPML'} complaint (${targetLanguage.toUpperCase()})`
          );
          setErrorMessage(
            'Saved for when online. Your complaint draft request was queued for retry.'
          );
          return;
        }
        const response = await createComplaintDraft(payload, signal);
        setDraftText(response.fullText);
        setAuthority(response.authority);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (isNetworkFailure(error)) {
          await enqueue(
            'complaint_draft',
            payload,
            `${targetCategory === 'auto_fare' ? 'RTO' : 'PMPML'} complaint (${targetLanguage.toUpperCase()})`
          );
          setErrorMessage(
            'Saved for when online. Your complaint draft request was queued for retry.'
          );
          return;
        }
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to generate complaint draft.'
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [incidentLocation, initialFareResult, notes, routeNumber, vehiclePlate]
  );

  useEffect(() => {
    const controller = new AbortController();
    void generateDraft(language, category, controller.signal);
    return () => controller.abort();
    // Auto-generate when panel mounts or language/category toggles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, category]);

  const handleCopy = async () => {
    if (!draftText.trim()) return;
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(draftText);
    }
    setCopied(true);
  };

  const handleWhatsAppShare = () => {
    if (!draftText.trim()) return;
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(draftText)}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <Card tone="purple" padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold text-slate-900">
              RTO / PMPML Complaint Draft Generator
            </h3>
            <Badge variant="verified" showIcon={false}>
              Manual Review Required
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Review and edit your factual draft below. Nothing is submitted automatically.
          </p>
        </div>

        {onClose && (
          <Button variant="ghost" size="sm" aria-label="Close complaint draft" onClick={onClose}>
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      {/* Category & Language Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Complaint authority" className="flex gap-2">
          <Button
            variant={category === 'auto_fare' ? 'primary' : 'outline'}
            size="sm"
            aria-pressed={category === 'auto_fare'}
            onClick={() => setCategory('auto_fare')}
          >
            Auto Fare (RTO)
          </Button>
          <Button
            variant={category === 'shuttle_service' ? 'primary' : 'outline'}
            size="sm"
            aria-pressed={category === 'shuttle_service'}
            onClick={() => setCategory('shuttle_service')}
          >
            PMPML Shuttle
          </Button>
        </div>

        <div role="group" aria-label="Draft language" className="flex gap-2">
          <Button
            variant={language === 'en' ? 'primary' : 'outline'}
            size="sm"
            aria-pressed={language === 'en'}
            onClick={() => setLanguage('en')}
          >
            English (EN)
          </Button>
          <Button
            variant={language === 'mr' ? 'primary' : 'outline'}
            size="sm"
            aria-pressed={language === 'mr'}
            onClick={() => setLanguage('mr')}
          >
            मराठी (MR)
          </Button>
        </div>
      </div>

      {/* Optional Confirmed Evidence */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          id="complaint-vehicle-plate"
          label="Confirmed Vehicle Plate (optional)"
          placeholder="e.g. MH 12 AB 1234"
          value={vehiclePlate}
          onChange={(event) => setVehiclePlate(event.target.value)}
        />

        <Input
          id="complaint-location"
          label="Incident Location (optional)"
          placeholder="e.g. Wakad Chowk Metro Exit"
          value={incidentLocation}
          onChange={(event) => setIncidentLocation(event.target.value)}
        />

        {category === 'shuttle_service' && (
          <Input
            id="complaint-route-number"
            label="PMPML Route Number (optional)"
            placeholder="e.g. 52"
            value={routeNumber}
            onChange={(event) => setRouteNumber(event.target.value)}
          />
        )}

        <Input
          id="complaint-notes"
          label="Additional Notes (optional)"
          placeholder="Only confirmed factual observations"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>

      <div className="flex justify-end">
        <Button
          variant="secondary"
          size="sm"
          disabled={isGenerating}
          onClick={() => void generateDraft(language, category)}
        >
          {isGenerating ? 'Generating...' : 'Refresh Draft with Details'}
        </Button>
      </div>

      {errorMessage && (
        <ErrorState
          title="Could not generate complaint draft"
          message={errorMessage}
          onRetry={() => void generateDraft(language, category)}
        />
      )}

      {authority && (
        <AlertBanner tone="info" title={`Addressed to: ${authority}`}>
          Edit any line in the draft below before copying or sharing on WhatsApp.
        </AlertBanner>
      )}

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="complaint-draft-textarea"
          className="text-sm font-semibold text-slate-900"
        >
          Complaint Draft (Editable)
        </label>
        <textarea
          id="complaint-draft-textarea"
          rows={10}
          value={draftText}
          onChange={(event) => {
            setDraftText(event.target.value);
            setCopied(false);
          }}
          className="w-full rounded-control border border-slate-300 bg-surface-card p-3.5 font-devanagari text-sm leading-relaxed text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-metro-purple"
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          variant="outline"
          size="md"
          disabled={!draftText.trim()}
          onClick={() => void handleCopy()}
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Draft</span>
            </>
          )}
        </Button>

        <Button
          variant="primary"
          size="md"
          disabled={!draftText.trim()}
          onClick={handleWhatsAppShare}
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          <span>Share on WhatsApp</span>
        </Button>
      </div>
    </Card>
  );
}
