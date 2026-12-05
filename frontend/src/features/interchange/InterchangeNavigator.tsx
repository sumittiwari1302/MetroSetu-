import { useCallback, useEffect, useMemo, useState } from 'react';
import { Accessibility, ArrowLeftRight, Footprints, Ticket } from 'lucide-react';
import type {
  DistrictCourtInterchangeResponse,
  TargetInterchangeLine,
} from '@shared/types';
import { fetchDistrictCourtInterchange } from '@/api/interchange';
import { useOnlineStatus } from '@/components/layout/OnlineStatusBadge';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  ErrorState,
  LoadingSkeleton,
} from '@/components/ui';
import { useLanguage } from '@/context/LanguageContext';
import { InterchangeStepCard } from './InterchangeStepCard';

const LINE_OPTIONS: ReadonlyArray<{
  id: TargetInterchangeLine;
  label: string;
  corridor: string;
  activeClass: string;
}> = [
  {
    id: 'purple',
    label: 'Purple Line',
    corridor: 'PCMC – Swargate',
    activeClass: 'border-metro-purple bg-metro-purple text-white',
  },
  {
    id: 'aqua',
    label: 'Aqua Line',
    corridor: 'Vanaz – Ramwadi',
    activeClass: 'border-metro-aqua bg-metro-aqua text-white',
  },
];

export function InterchangeNavigator() {
  const isOnline = useOnlineStatus();
  const { language } = useLanguage();
  const [targetLine, setTargetLine] = useState<TargetInterchangeLine>('purple');
  const [dataset, setDataset] = useState<DistrictCourtInterchangeResponse | null>(null);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [showAccessibility, setShowAccessibility] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadInterchange = useCallback(
    async (line: TargetInterchangeLine, signal?: AbortSignal) => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const data = await fetchDistrictCourtInterchange(line, signal);
        setDataset(data);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Unable to load District Court interchange guide.'
        );
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadInterchange(targetLine, controller.signal);
    return () => controller.abort();
  }, [loadInterchange, targetLine]);

  const handleSelectLine = (line: TargetInterchangeLine) => {
    if (line === targetLine) return;
    setTargetLine(line);
    setCompletedStepIds([]);
  };

  const handleToggleStep = (stepId: string) => {
    setCompletedStepIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
  };

  const steps = useMemo(() => dataset?.steps ?? [], [dataset]);
  const selectedLineInfo = useMemo(
    () =>
      dataset?.connectingLines.find((item) => item.line === targetLine) ??
      dataset?.connectingLines[0],
    [dataset, targetLine]
  );

  const completedCount = steps.filter((step) =>
    completedStepIds.includes(step.id)
  ).length;

  return (
    <section aria-labelledby="interchange-navigator-heading" className="w-full space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="interchange-navigator-heading"
            className="text-xl font-semibold tracking-tight text-slate-900"
          >
            District Court Interchange Guide
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Step-by-step transfer from Pink Line (Line 3) to Maha Metro Purple or Aqua Line.
          </p>
        </div>

        {dataset?.lastVerifiedAt && (
          <Badge variant="verified">
            Verified static guide · {new Date(dataset.lastVerifiedAt).toLocaleDateString('en-IN')}
          </Badge>
        )}
      </div>

      {/* Target Line Selector */}
      {!isOnline && (
        <AlertBanner tone="warning" role="status" title="Offline Mode — Using cached verified data">
          Showing cached static District Court transfer instructions (not live station telemetry).
        </AlertBanner>
      )}

      <div
        role="group"
        aria-label="Select destination metro line"
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
      >
        {LINE_OPTIONS.map((option) => {
          const isActive = targetLine === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleSelectLine(option.id)}
              className={[
                'flex min-h-[52px] items-center justify-between rounded-card border px-4 py-3 text-left transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-metro-purple focus-visible:ring-offset-2',
                isActive
                  ? option.activeClass
                  : 'border-slate-300 bg-white text-slate-900 hover:bg-slate-50',
              ].join(' ')}
            >
              <div>
                <p className="text-base font-semibold">{option.label}</p>
                <p
                  className={
                    isActive ? 'text-xs text-white/90' : 'text-xs text-slate-600'
                  }
                >
                  {option.corridor}
                </p>
              </div>
              <ArrowLeftRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {/* Controls Row: Progress + Accessibility Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-700" aria-live="polite">
          {steps.length > 0
            ? `${completedCount} of ${steps.length} steps completed`
            : 'Preparing transfer steps...'}
        </p>

        <Button
          variant={showAccessibility ? 'primary' : 'outline'}
          size="sm"
          aria-pressed={showAccessibility}
          onClick={() => setShowAccessibility((prev) => !prev)}
        >
          <Accessibility className="h-4 w-4" aria-hidden="true" />
          <span>
            {showAccessibility ? 'Hide accessibility notes' : 'Show accessibility notes'}
          </span>
        </Button>
      </div>

      {isLoading && <LoadingSkeleton lines={4} />}

      {!isLoading && errorMessage && (
        <ErrorState
          title="Could not load interchange guide"
          message={errorMessage}
          onRetry={() => void loadInterchange(targetLine)}
        />
      )}

      {!isLoading && !errorMessage && dataset && (
        <div className="space-y-4">
          {/* Overview & Bridge Walk Callout */}
          <Card tone={targetLine === 'aqua' ? 'aqua' : 'purple'} padding="md">
            <div className="flex flex-wrap items-center gap-3 text-sm font-semibold text-slate-900">
              <span className="inline-flex items-center gap-1.5">
                <Footprints className="h-4 w-4 text-metro-purple" aria-hidden="true" />
                ~{dataset.bridgeDistanceMeters}m footover bridge
              </span>
              <span>·</span>
              <span>~{dataset.estimatedTotalWalkMinutes} min transfer</span>
              {selectedLineInfo && (
                <>
                  <span>·</span>
                  <span className="capitalize">
                    {selectedLineInfo.name[language]} ({selectedLineInfo.stationLevel.replace('_', ' ')})
                  </span>
                </>
              )}
            </div>

            {selectedLineInfo && (
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {selectedLineInfo.guidance[language]}
              </p>
            )}
          </Card>

          {/* Separate QR vs NCMC Ticketing Callout */}
          <AlertBanner
            tone="warning"
            title="Paid Area Exit & Separate Ticketing Required"
          >
            <div className="mt-1 space-y-1.5 text-sm">
              <p className="flex items-start gap-1.5">
                <Ticket className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  <strong>QR Tickets:</strong> {dataset.ticketing.qrRule[language]}
                </span>
              </p>
              <p>
                <strong>NCMC Card:</strong> {dataset.ticketing.ncmcRule[language]}
              </p>
            </div>
          </AlertBanner>

          {/* Optional Accessibility Summary */}
          {showAccessibility && dataset.accessibilitySummary.length > 0 && (
            <Card tone="default" padding="md" className="border-sky-200 bg-sky-50/50">
              <h3 className="text-sm font-semibold text-sky-950">
                Station Accessibility Summary
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-sky-950">
                {dataset.accessibilitySummary.map((item) => (
                  <li key={item.id}>{item.description[language]}</li>
                ))}
              </ul>
            </Card>
          )}

          {/* Numbered Transfer Steps */}
          <ol className="space-y-3" aria-label="Interchange transfer steps">
            {steps.map((step) => (
              <li key={step.id}>
                <InterchangeStepCard
                  step={step}
                  language={language}
                  isCompleted={completedStepIds.includes(step.id)}
                  showAccessibility={showAccessibility}
                  onToggleComplete={handleToggleStep}
                />
              </li>
            ))}
          </ol>

          <p className="text-xs leading-relaxed text-slate-500">
            {dataset.disclaimer[language]}
          </p>
        </div>
      )}
    </section>
  );
}
