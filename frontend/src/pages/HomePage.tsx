import { useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Bus,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  Mic,
  ShieldCheck,
  Sparkles,
  TrainFront,
  WifiOff,
} from 'lucide-react';
import { useRouter, type AppRoutePath } from '@/router/RouterContext';
import { RevealSection } from '@/components/ui/RevealSection';

const SAMPLE_STATIONS = [
  'Maan (Megapolis Circle)',
  'Hinjawadi Phase I',
  'Wakad Chowk',
  'Balewadi High Street',
  'Balewadi Phata',
  'Aundh',
  'Savitribai Phule Pune University',
  'Agriculture College',
  'District Court, Pune (Civil Court)',
] as const;

const FLOATING_FEATURES: readonly {
  title: string;
  description: string;
  path: AppRoutePath;
  icon: typeof TrainFront;
}[] = [
  {
    title: 'Smart Metro Guidance',
    description: 'Verified Pink Line operational & skipped station status across 23 stops.',
    path: '/explore',
    icon: TrainFront,
  },
  {
    title: 'District Court Interchange',
    description: 'Step-by-step Pink, Purple, and Aqua Line transfer directions.',
    path: '/interchange',
    icon: ArrowLeftRight,
  },
  {
    title: 'PMPML Shuttle Finder',
    description: 'Verified feeder bus routes from Wakad Chowk and TCS Maan hubs.',
    path: '/shuttles',
    icon: Bus,
  },
  {
    title: 'Auto Fare Protection',
    description: 'Deterministic Pune RTA fare checks and instant overcharge detection.',
    path: '/fare-shield',
    icon: ShieldCheck,
  },
] as const;

export function HomePage() {
  const { navigate } = useRouter();
  const [origin, setOrigin] = useState('Wakad Chowk');
  const [destination, setDestination] = useState('District Court, Pune (Civil Court)');
  const [travelTime, setTravelTime] = useState('09:30');

  const handlePlannerSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetPath: AppRoutePath = destination.toLowerCase().includes('district court')
      ? '/interchange'
      : '/explore';
    navigate(targetPath, { origin, destination, travelTime });
  };

  return (
    <div className="bg-white text-[#252525]">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-200/80">
        <div className="absolute inset-0">
          <img
            src="/assets/pune-metro-pink-line.jpg"
            alt="Pune Metro Line 3 Pink Line train at elevated station"
            className="h-full w-full object-cover object-center"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/88 to-[#FFF1F6]/75"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-white/40"
            aria-hidden="true"
          />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20 lg:px-8">
          <div className="max-w-2xl animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#FCE7F3] bg-[#FFF1F6]/90 px-3.5 py-1 text-xs font-semibold tracking-wider text-[#E83E8C] backdrop-blur-sm">
              SMARTER URBAN MOBILITY • PUNE
            </span>

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-[#252525] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.1]">
              Your Journey. Smarter with <span className="text-[#E83E8C]">MetroSetu.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-[#64748B] sm:text-lg">
              Navigate Pune Metro, discover last-mile connections and travel with confidence — all
              through one intelligent commuter companion.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/explore')}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#E83E8C] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#d12f7a] active:scale-[0.98]"
              >
                <span>Plan Your Journey</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <a
                href="#core-features"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 bg-white/90 px-6 py-3 text-sm font-semibold text-[#252525] backdrop-blur-sm transition-colors hover:border-[#E83E8C] hover:text-[#E83E8C]"
              >
                <span>Explore Features</span>
              </a>
            </div>
          </div>

          {/* 2. QUICK JOURNEY PLANNER */}
          <form
            onSubmit={handlePlannerSubmit}
            aria-label="Quick journey planner"
            className="mt-10 rounded-2xl border border-slate-200/80 bg-white/85 p-4 shadow-lg backdrop-blur-md sm:p-5"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4 md:items-end">
              <div>
                <label
                  htmlFor="planner-origin"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#64748B]"
                >
                  Starting Point
                </label>
                <div className="relative mt-1.5">
                  <MapPin
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#E83E8C]"
                    aria-hidden="true"
                  />
                  <select
                    id="planner-origin"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-medium text-[#252525]"
                  >
                    {SAMPLE_STATIONS.map((station) => (
                      <option key={station} value={station}>
                        {station}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="planner-destination"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#64748B]"
                >
                  Destination
                </label>
                <div className="relative mt-1.5">
                  <Compass
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id="planner-destination"
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="Station or last-mile stop"
                    className="h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-medium text-[#252525]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="planner-time"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#64748B]"
                >
                  Travel Time
                </label>
                <div className="relative mt-1.5">
                  <Clock
                    className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]"
                    aria-hidden="true"
                  />
                  <input
                    id="planner-time"
                    type="time"
                    value={travelTime}
                    onChange={(e) => setTravelTime(e.target.value)}
                    className="h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm font-medium text-[#252525]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#252525] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E83E8C]"
              >
                <span>Find My Route</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* 3. FLOATING GLASSMORPHIC FEATURE CARDS */}
          <div
            id="core-features"
            className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {FLOATING_FEATURES.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <button
                  key={feature.title}
                  type="button"
                  onClick={() => navigate(feature.path)}
                  style={{ animationDelay: `${idx * 120}ms` }}
                  className="animate-float-slow group flex flex-col items-start rounded-2xl border border-slate-200/80 bg-white/85 p-5 text-left shadow-sm backdrop-blur-md transition-all hover:-translate-y-1 hover:border-[#FCE7F3] hover:shadow-md"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF1F6] text-[#E83E8C] transition-colors group-hover:bg-[#E83E8C] group-hover:text-white">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="mt-3.5 text-sm font-bold text-[#252525]">{feature.title}</h2>
                  <p className="mt-1 text-xs leading-5 text-[#64748B]">{feature.description}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. HOW METROSETU WORKS */}
      <RevealSection className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#E83E8C]">
            End-to-End Commute Flow
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#252525] sm:text-3xl">
            How MetroSetu Works
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#64748B]">
            Three verified steps from checking your Pink Line boarding station to reaching your
            final doorstep fairly.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Check Station & Skipped Stops',
              body: 'Instantly see which of the 23 Pink Line stations are operational and which intermediate stops are currently skipped, with verified nearby alternatives.',
              action: 'Explore Stations',
              path: '/explore' as AppRoutePath,
            },
            {
              step: '02',
              title: 'Navigate District Court & Shuttles',
              body: 'Follow step-by-step Pink to Purple/Aqua transfer guidance at District Court, or match verified PMPML feeder buses from Wakad Chowk and TCS Maan.',
              action: 'Open Interchange Guide',
              path: '/interchange' as AppRoutePath,
            },
            {
              step: '03',
              title: 'Verify Auto Fare or Ask AI',
              body: 'Calculate deterministic Pune RTA metered fares before boarding an auto, or snap a meter/sign photo and confirm extracted details with Snap + Speak.',
              action: 'Launch Fare Shield',
              path: '/fare-shield' as AppRoutePath,
            },
          ].map((item) => (
            <div
              key={item.step}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6"
            >
              <div>
                <span className="text-xs font-bold tracking-widest text-[#E83E8C]">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-lg font-bold text-[#252525]">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#64748B]">{item.body}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate(item.path)}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#E83E8C] hover:underline"
              >
                <span>{item.action}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </RevealSection>

      {/* 5. SNAP + SPEAK SHOWCASE */}
      <RevealSection className="border-y border-slate-200 bg-[#FFF1F6]/50 py-16">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FCE7F3] bg-white px-3 py-1 text-xs font-semibold text-[#E83E8C]">
              <img src="/assets/google-gemini.svg" alt="Google Gemini" className="h-4 w-4" />
              <span>Powered by Google Gemini</span>
            </div>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#252525] sm:text-3xl">
              Snap a Photo or Speak in Marathi, Hindi, or English.
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#64748B] sm:text-base">
              Point your camera at a station board, auto meter, or number plate — or record a quick
              voice question. MetroSetu always requires your confirmation before applying any
              extracted value.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/assistant')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#E83E8C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#d12f7a]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Try Snap + Speak</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <Camera className="h-6 w-6 text-[#E83E8C]" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-bold text-[#252525]">Visual Recognition</h3>
              <p className="mt-1 text-xs leading-5 text-[#64748B]">
                Upload or snap station signs and auto meters with client-side validation and
                mandatory edit/confirm step.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <Mic className="h-6 w-6 text-[#E83E8C]" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-bold text-[#252525]">Multilingual Voice</h3>
              <p className="mt-1 text-xs leading-5 text-[#64748B]">
                Record voice queries in English, Marathi, or Hindi with graceful browser permission
                fallbacks.
              </p>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* 6. LAST-MILE CONNECTIVITY SECTION */}
      <RevealSection className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC]">
            <img
              src="/assets/pmpml-bus.jpg"
              alt="PMPML city bus serving Pune commuters"
              loading="lazy"
              className="h-72 w-full object-cover sm:h-80"
            />
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E83E8C]">
              Last-Mile Connectivity
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#252525] sm:text-3xl">
              Verified PMPML Feeders &amp; Fair Auto Estimates
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#64748B] sm:text-base">
              Avoid guesswork outside Hinjawadi, Wakad Chowk, and Baner stations. Discover
              verified PMPML feeder routes first, or verify metered auto fares with Pune RTA
              calculations.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/shuttles')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#252525] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E83E8C]"
              >
                <Bus className="h-4 w-4" aria-hidden="true" />
                <span>Find PMPML Shuttles</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/fare-shield')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#252525] hover:border-[#E83E8C] hover:text-[#E83E8C]"
              >
                <span>Check Auto Fare</span>
              </button>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* 7. OFFLINE ASSISTANCE & WHY METROSETU */}
      <RevealSection className="border-t border-slate-200 bg-[#F8FAFC] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-7">
              <div className="flex items-center gap-2.5 text-[#E83E8C]">
                <WifiOff className="h-5 w-5" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Offline-Resilient Design
                </span>
              </div>
              <h3 className="mt-3 text-xl font-bold text-[#252525]">
                Built for Underground &amp; Weak-Signal Stations
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#64748B]">
                Core Pink Line station lists, District Court interchange steps, and PMPML feeder
                directories are structured as lightweight static datasets so commuters are never
                stranded when mobile data drops.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#E83E8C]">
                Why MetroSetu
              </p>
              <h3 className="mt-3 text-xl font-bold text-[#252525]">
                Honest, Verified Data — Zero Guesswork
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[#64748B]">
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#E83E8C]"
                    aria-hidden="true"
                  />
                  <span>Explicitly distinguishes verified static data from live telemetry.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#E83E8C]"
                    aria-hidden="true"
                  />
                  <span>Deterministic backend auto-fare math — AI never invents tariffs.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#E83E8C]"
                    aria-hidden="true"
                  />
                  <span>Devanagari-friendly typography for English, Marathi, and Hindi.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* 8. FINAL CTA */}
      <RevealSection className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#FCE7F3] bg-[#FFF1F6] p-8 sm:flex-row sm:items-center sm:p-10">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#252525]">
              Ready to navigate Pune Metro with confidence?
            </h2>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Check Pink Line station status, plan your District Court transfer, or ask the AI
              assistant.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="inline-flex min-h-[46px] shrink-0 items-center gap-2 rounded-xl bg-[#E83E8C] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#d12f7a]"
          >
            <span>Start Exploring</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </RevealSection>
    </div>
  );
}
