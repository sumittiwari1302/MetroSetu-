import { FileWarning } from 'lucide-react';
import type { AutoFareResult } from '@shared/types';
import { AlertBanner, Badge, Button, Card } from '@/components/ui';

export interface FareBreakdownCardProps {
  result: AutoFareResult;
  onDraftComplaint?: (result: AutoFareResult) => void;
}

function formatInr(amount: number): string {
  return Number.isInteger(amount) ? `₹${amount}` : `₹${amount.toFixed(2)}`;
}

export function FareBreakdownCard({
  result,
  onDraftComplaint,
}: FareBreakdownCardProps) {
  const { comparison } = result;
  const isOvercharged = Boolean(comparison?.isOvercharged);

  return (
    <Card tone={isOvercharged ? 'default' : 'pink'} padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-slate-900">
          Official Fare Estimate Breakdown
        </h3>

        {comparison && (
          <Badge variant={isOvercharged ? 'skipped' : 'operational'}>
            {isOvercharged
              ? `Overcharged by +${formatInr(comparison.differenceInr)}`
              : 'Fair Quote'}
          </Badge>
        )}
      </div>

      {/* Side-by-side Comparison */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-control border border-slate-200 bg-surface-muted p-3.5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
            Estimated Official Fare
          </p>
          <p
            data-testid="estimated-fare-value"
            className="mt-1 text-2xl font-bold text-slate-900"
          >
            {formatInr(result.totalEstimatedFareInr)}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            For {result.distanceKm} km trip
          </p>
        </div>

        {comparison && (
          <div
            className={[
              'rounded-control border p-3.5',
              isOvercharged
                ? 'border-amber-300 bg-amber-50/70'
                : 'border-emerald-200 bg-emerald-50/60',
            ].join(' ')}
          >
            <p className="text-xs font-medium uppercase tracking-wide text-slate-700">
              Driver&apos;s Quoted Fare
            </p>
            <p
              data-testid="quoted-fare-value"
              className="mt-1 text-2xl font-bold text-slate-900"
            >
              {formatInr(comparison.quotedFareInr)}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-700">
              {isOvercharged
                ? `+${formatInr(comparison.differenceInr)} (${comparison.overchargePercentage}% above estimate)`
                : comparison.differenceInr < 0
                  ? `${formatInr(Math.abs(comparison.differenceInr))} below estimate`
                  : 'Matches official estimate'}
            </p>
          </div>
        )}
      </div>

      {isOvercharged && comparison && (
        <AlertBanner
          tone="warning"
          title={`Overcharge Alert: +${formatInr(comparison.differenceInr)} above official tariff estimate`}
          action={
            onDraftComplaint ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onDraftComplaint(result)}
              >
                <FileWarning className="h-4 w-4" aria-hidden="true" />
                <span>Draft RTO Complaint</span>
              </Button>
            ) : undefined
          }
        >
          Quoted {formatInr(comparison.quotedFareInr)} vs. estimated{' '}
          {formatInr(result.totalEstimatedFareInr)}. You can generate an RTO
          complaint draft with these trip details.
        </AlertBanner>
      )}

      {/* Itemized Breakdown */}
      <dl className="divide-y divide-slate-200 rounded-control border border-slate-200 bg-white px-4 text-sm">
        <div className="flex items-center justify-between py-2.5">
          <dt className="text-slate-700">Base fare (first 1.5 km)</dt>
          <dd className="font-medium text-slate-900">{formatInr(result.baseFareInr)}</dd>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <dt className="text-slate-700">
            Extra distance ({result.additionalDistanceKm} km)
          </dt>
          <dd className="font-medium text-slate-900">{formatInr(result.distanceFareInr)}</dd>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <dt className="text-slate-700">
            Night surcharge ({result.tariff.nightWindow})
          </dt>
          <dd className="font-medium text-slate-900">
            {formatInr(result.nightSurchargeInr)}
          </dd>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <dt className="text-slate-700">
            Large luggage ({result.luggageItems} item{result.luggageItems === 1 ? '' : 's'})
          </dt>
          <dd className="font-medium text-slate-900">{formatInr(result.luggageFeeInr)}</dd>
        </div>
        <div className="flex items-center justify-between py-3 font-semibold text-slate-900">
          <dt>Total Estimated Fare</dt>
          <dd>{formatInr(result.totalEstimatedFareInr)}</dd>
        </div>
      </dl>

      {/* Tariff Disclaimer */}
      <div className="rounded-control bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
        <p data-testid="tariff-disclaimer">{result.disclaimer}</p>
        <p className="mt-1 text-slate-500">
          Source: {result.tariff.source} (Effective: {result.tariff.effectiveFrom})
        </p>
      </div>
    </Card>
  );
}
