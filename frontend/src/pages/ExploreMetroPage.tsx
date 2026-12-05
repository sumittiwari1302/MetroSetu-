import { StationExplorer } from '@/features/stations/StationExplorer';
import { useRouter } from '@/router/RouterContext';

export function ExploreMetroPage() {
  const { prefill } = useRouter();

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 md:grid-cols-3">
        <div className="md:col-span-2">
          <span className="inline-block rounded-full bg-[#FFF1F6] px-3 py-1 text-xs font-semibold text-[#E83E8C]">
            Pune Metro Line 3 • Pink Line
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#252525] sm:text-3xl">
            Explore Metro Stations
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B]">
            Search all 23 Pink Line stations between Maan (Hinjawadi) and District Court in
            English, Marathi, or Hindi. Operational and skipped stops are clearly marked from our
            verified static dataset.
          </p>
          {prefill.origin || prefill.destination ? (
            <p className="mt-3 rounded-xl border border-[#FCE7F3] bg-white px-3.5 py-2 text-xs font-medium text-[#252525]">
              Planned route: <strong className="text-[#E83E8C]">{prefill.origin ?? 'Any'}</strong>{' '}
              → <strong className="text-[#E83E8C]">{prefill.destination ?? 'Any'}</strong>
            </p>
          ) : null}
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200">
          <img
            src="/assets/pune-metro-station.jpg"
            alt="Pune Metro train arriving at station"
            className="h-44 w-full object-cover"
          />
        </div>
      </div>

      <StationExplorer />
    </div>
  );
}
