import { Check, Accessibility, Footprints, MapPin } from 'lucide-react';
import type { DistrictCourtStep, SupportedLanguage } from '@shared/types';
import { Badge, Card } from '@/components/ui';

export interface InterchangeStepCardProps {
  step: DistrictCourtStep;
  language: SupportedLanguage;
  isCompleted: boolean;
  showAccessibility: boolean;
  onToggleComplete: (stepId: string) => void;
}

export function InterchangeStepCard({
  step,
  language,
  isCompleted,
  showAccessibility,
  onToggleComplete,
}: InterchangeStepCardProps) {
  const title = step.title[language];
  const instruction = step.instruction[language];
  const landmark = step.landmark?.[language];
  const accessibilityNote = step.accessibility.note[language];

  return (
    <Card
      tone={isCompleted ? 'default' : 'purple'}
      padding="md"
      className={isCompleted ? 'bg-slate-50/90 opacity-85' : ''}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={isCompleted}
          aria-label={`Mark step ${step.order}: ${title} as ${isCompleted ? 'incomplete' : 'completed'}`}
          onClick={() => onToggleComplete(step.id)}
          className={[
            'mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 text-base font-bold transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-metro-purple focus-visible:ring-offset-2',
            isCompleted
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-metro-purple bg-metro-purple-tint text-metro-purple-dark hover:bg-metro-purple hover:text-white',
          ].join(' ')}
        >
          {isCompleted ? <Check className="h-5 w-5" aria-hidden="true" /> : step.order}
        </button>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3
              className={[
                'text-base font-semibold leading-snug text-slate-900 sm:text-lg',
                isCompleted ? 'line-through text-slate-600' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {title}
            </h3>

            <Badge
              variant={step.verificationStatus === 'verified' ? 'verified' : 'estimate'}
            >
              {step.verificationStatus === 'verified' ? 'Verified' : 'Unverified detail'}
            </Badge>
          </div>

          <p className="text-sm leading-relaxed text-slate-800 sm:text-base">
            {instruction}
          </p>

          {(step.approxDistanceMeters || step.estimatedMinutes !== undefined || landmark) && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-medium text-slate-600 sm:text-sm">
              {step.approxDistanceMeters && (
                <span className="inline-flex items-center gap-1">
                  <Footprints className="h-4 w-4 text-metro-purple" aria-hidden="true" />
                  ~{step.approxDistanceMeters}m walk
                </span>
              )}
              {step.estimatedMinutes !== undefined && step.estimatedMinutes > 0 && (
                <span>~{step.estimatedMinutes} min</span>
              )}
              {landmark && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  {landmark}
                </span>
              )}
            </div>
          )}

          {showAccessibility && (
            <div
              data-testid={`accessibility-note-${step.id}`}
              className="mt-2 rounded-control border border-sky-200 bg-sky-50/80 p-3 text-xs leading-relaxed text-sky-950 sm:text-sm"
            >
              <div className="flex items-start gap-2">
                <Accessibility className="mt-0.5 h-4 w-4 shrink-0 text-sky-800" aria-hidden="true" />
                <div>
                  <span className="font-semibold">
                    Accessibility ({step.accessibility.status === 'verified' ? 'Verified' : 'Unverified'}):{' '}
                  </span>
                  <span>{accessibilityNote}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
