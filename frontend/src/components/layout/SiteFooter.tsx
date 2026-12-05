import { useEffect, useState } from 'react';
import { ArrowUp, TrainFront } from 'lucide-react';
import { useRouter } from '@/router/RouterContext';

export function SiteFooter() {
  const { navigate } = useRouter();
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <footer className="border-t border-slate-200 bg-[#F8FAFC] text-[#252525]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E83E8C] text-white">
                <TrainFront className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-lg font-bold tracking-tight">
                MetroSetu <span className="text-[#E83E8C]">Pune</span>
              </span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-6 text-[#64748B]">
              Your Intelligent Companion for Smarter Metro Travel. Built for Pune Metro Pink,
              Purple, and Aqua Line commuters with verified static data and deterministic fare
              protection.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <img src="/assets/google-gemini.svg" alt="Google Gemini" className="h-5 w-auto" />
              <img src="/assets/google-maps.svg" alt="Google Maps Platform" className="h-5 w-auto" />
              <img src="/assets/google-cloud.svg" alt="Google Cloud" className="h-5 w-auto" />
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Commuter Tools
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a
                  href="/explore"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/explore');
                  }}
                  className="text-[#252525] hover:text-[#E83E8C]"
                >
                  Explore Metro
                </a>
              </li>
              <li>
                <a
                  href="/interchange"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/interchange');
                  }}
                  className="text-[#252525] hover:text-[#E83E8C]"
                >
                  District Court Interchange
                </a>
              </li>
              <li>
                <a
                  href="/shuttles"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/shuttles');
                  }}
                  className="text-[#252525] hover:text-[#E83E8C]"
                >
                  PMPML Shuttle Finder
                </a>
              </li>
              <li>
                <a
                  href="/fare-shield"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/fare-shield');
                  }}
                  className="text-[#252525] hover:text-[#E83E8C]"
                >
                  Auto Fare Shield
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Platform
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a
                  href="/assistant"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/assistant');
                  }}
                  className="text-[#252525] hover:text-[#E83E8C]"
                >
                  Snap + Speak AI
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/about');
                  }}
                  className="text-[#252525] hover:text-[#E83E8C]"
                >
                  About MetroSetu
                </a>
              </li>
            </ul>
            <p className="mt-4 text-xs leading-5 text-[#64748B]">
              Static verified datasets are clearly labeled. Never represented as live telemetry.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-[#64748B] sm:flex-row">
          <p>© 2026 MetroSetu Pune. MIT License.</p>
          <p>Built by Sumit Tiwari, Khushi Shah &amp; Rudraabhishek Sharma.</p>
        </div>
      </div>

      {showBackToTop ? (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          className="fixed bottom-5 right-5 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-[#252525] shadow-md backdrop-blur-md transition-all hover:border-[#E83E8C] hover:text-[#E83E8C]"
        >
          <ArrowUp className="h-5 w-5" aria-hidden="true" />
        </button>
      ) : null}
    </footer>
  );
}
