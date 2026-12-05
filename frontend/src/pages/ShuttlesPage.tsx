import { ShuttleDiscovery } from '@/features/shuttles/ShuttleDiscovery';
import { useRouter } from '@/router/RouterContext';

export function ShuttlesPage() {
  const { navigate } = useRouter();

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 md:grid-cols-3">
        <div className="md:col-span-2">
          <span className="inline-block rounded-full bg-[#FFF1F6] px-3 py-1 text-xs font-semibold text-[#E83E8C]">
            Verified PMPML Feeders
          </span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#252525] sm:text-3xl">
            PMPML Shuttle Finder
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B]">
            Search verified static PMPML feeder routes connecting Wakad Chowk and TCS Maan metro
            hubs to nearby residential and IT corridors.
          </p>
        </div>
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <img
            src="/assets/pmpml-bus.jpg"
            alt="PMPML city bus in Pune"
            className="h-44 w-full object-cover"
          />
        </div>
      </div>

      <ShuttleDiscovery onFallbackToAutoFare={() => navigate('/fare-shield')} />
    </div>
  );
}
