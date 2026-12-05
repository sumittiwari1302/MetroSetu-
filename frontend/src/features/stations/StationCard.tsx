import type { PinkLineStation, PinkLineStationStatus } from '@shared/types';
import { Badge, Card, type BadgeVariant } from '@/components/ui';

interface StatusDisplayMeta {
  label: string;
  badgeVariant: BadgeVariant;
  cardTone: 'pink' | 'default';
  extraCardClass: string;
}

const STATUS_DISPLAY: Record<PinkLineStationStatus, StatusDisplayMeta> = {
  operational: {
    label: 'Operational',
    badgeVariant: 'operational',
    cardTone: 'pink',
    extraCardClass: '',
  },
  skipped: {
    label: 'Skipped / Non-Operational',
    badgeVariant: 'skipped',
    cardTone: 'default',
    extraCardClass: 'border-dashed border-amber-400 bg-amber-50/60',
  },
  unverified: {
    label: 'Status Unverified',
    badgeVariant: 'neutral',
    cardTone: 'default',
    extraCardClass: 'border-slate-300 bg-slate-50',
  },
};

export interface StationCardProps {
  station: PinkLineStation;
  isSelected: boolean;
  onSelect: (station: PinkLineStation) => void;
}

export function StationCard({ station, isSelected, onSelect }: StationCardProps) {
  const meta = STATUS_DISPLAY[station.status];

  return (
    <button
      type="button"
      onClick={() => onSelect(station)}
      aria-pressed={isSelected}
      className="w-full min-h-[44px] rounded-card text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-metro-purple focus-visible:ring-offset-2"
    >
      <Card
        tone={meta.cardTone}
        interactive
        padding="md"
        className={[
          meta.extraCardClass,
          isSelected ? 'ring-2 ring-metro-pink border-metro-pink' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {station.code}
              </span>
              {station.isInterchange && (
                <Badge variant="purple" showIcon={false}>
                  Interchange
                </Badge>
              )}
            </div>
            <h3 className="mt-1 text-base font-semibold text-slate-900">
              {station.names.en}
            </h3>
            <p className="mt-0.5 font-devanagari text-sm leading-relaxed text-slate-700">
              {station.names.mr} · {station.names.hi}
            </p>
          </div>

          <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
        </div>

        {station.status === 'skipped' && (
          <p className="mt-2.5 text-xs font-medium text-amber-950">
            Select card for skipped-station warning & verified alternative guidance
          </p>
        )}
      </Card>
    </button>
  );
}
