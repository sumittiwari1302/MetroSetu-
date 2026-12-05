import { ArrowRight, Bus, Info, MapPin } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import type { ShuttleRouteRecord } from '@/api/shuttles';

export interface ShuttleCardProps {
  route: ShuttleRouteRecord;
}

/**
 * Displays a verified static PMPML feeder shuttle route with boarding info and schedule disclaimer.
 */
export function ShuttleCard({ route }: ShuttleCardProps) {
  return (
    <Card className="flex flex-col justify-between gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span
              className="inline-flex h-9 w-9 items-center justify-center rounded-control bg-metro-pink-tint text-metro-pink-dark"
              aria-hidden="true"
            >
              <Bus className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                PMPML Feeder
              </p>
              <h3 className="text-lg font-bold text-slate-900">Route {route.routeNumber}</h3>
            </div>
          </div>

          <Badge variant="verified">Verified Static Route (Schedules may vary)</Badge>
        </div>

        <div className="rounded-control border border-slate-200 bg-slate-50 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900">
            <span>{route.origin}</span>
            <ArrowRight className="h-4 w-4 shrink-0 text-metro-pink-dark" aria-hidden="true" />
            <span>{route.destination}</span>
          </div>
          <p className="mt-1 text-xs text-slate-600">Metro Hub: {route.metroStation}</p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Via Stops</p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label={`Via stops for Route ${route.routeNumber}`}>
            {route.viaStops.map((stop) => (
              <li
                key={stop}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-800"
              >
                {stop}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-slate-200 pt-3 text-xs text-slate-700">
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-slate-900">Boarding:</strong> {route.boardingPoint}
          </span>
        </div>
        <p className="text-slate-600">{route.fareNote}</p>
        <div
          className="flex items-start gap-2 rounded-control border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-amber-950"
          role="note"
        >
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-800" aria-hidden="true" />
          <span>Live bus ETA unavailable — static verified route only.</span>
        </div>
      </div>
    </Card>
  );
}
