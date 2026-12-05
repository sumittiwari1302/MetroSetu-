import { useEffect, useState } from 'react';
import { Menu, TrainFront, X, ArrowRight } from 'lucide-react';
import { useRouter, type AppRoutePath } from '@/router/RouterContext';
import { useLanguage } from '@/context/LanguageContext';
import type { SupportedLanguage } from '@shared/types';
import { OnlineStatusBadge } from './OnlineStatusBadge';

interface NavLinkItem {
  path: AppRoutePath;
  label: string;
}

const NAV_LINKS: readonly NavLinkItem[] = [
  { path: '/', label: 'Home' },
  { path: '/explore', label: 'Explore Metro' },
  { path: '/interchange', label: 'Interchange' },
  { path: '/shuttles', label: 'Shuttle Finder' },
  { path: '/fare-shield', label: 'Fare Shield' },
  { path: '/assistant', label: 'AI Assistant' },
  { path: '/about', label: 'About' },
] as const;

const LANGUAGES: readonly { code: SupportedLanguage; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'mr', label: 'मरा' },
  { code: 'hi', label: 'हिं' },
] as const;

export function Navbar() {
  const { path, navigate } = useRouter();
  const { language, setLanguage } = useLanguage();
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 16);
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docHeight > 0 ? Math.min(100, Math.round((y / docHeight) * 100)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [path]);

  const handleNav = (to: AppRoutePath) => {
    setMobileOpen(false);
    navigate(to);
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'border-b border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-lg'
          : 'border-b border-slate-200/50 bg-white/75 backdrop-blur-md'
      }`}
    >
      <div
        className="h-[2px] bg-[#E83E8C] transition-[width] duration-150"
        style={{ width: `${scrollProgress}%` }}
        aria-hidden="true"
      />

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E83E8C]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E83E8C] text-white shadow-sm">
            <TrainFront className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-[#252525]">
              MetroSetu <span className="text-[#E83E8C]">Pune</span>
            </span>
            <span className="hidden text-[11px] font-medium text-[#64748B] sm:block">
              Urban Mobility Companion
            </span>
          </div>
        </a>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => {
            const isActive = path === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors xl:px-3 xl:text-sm ${
                  isActive
                    ? 'bg-[#FFF1F6] font-semibold text-[#E83E8C]'
                    : 'text-[#252525] hover:bg-[#F8FAFC] hover:text-[#E83E8C]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <OnlineStatusBadge />

          <div
            className="inline-flex rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5"
            role="group"
            aria-label="Language selector"
          >
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                aria-pressed={language === lang.code}
                className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                  language === lang.code
                    ? 'bg-white text-[#E83E8C] shadow-sm'
                    : 'text-[#64748B] hover:text-[#252525]'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleNav('/explore')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E83E8C] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#d12f7a] active:scale-[0.98]"
          >
            <span>Plan My Journey</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-[#252525] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div
          id="mobile-nav-drawer"
          className="border-t border-slate-200 bg-white/95 px-4 py-4 shadow-lg backdrop-blur-lg lg:hidden"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => {
              const isActive = path === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav(item.path);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[44px] items-center rounded-xl px-3.5 text-sm font-medium ${
                    isActive
                      ? 'bg-[#FFF1F6] font-semibold text-[#E83E8C]'
                      : 'text-[#252525] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div className="inline-flex rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  aria-pressed={language === lang.code}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                    language === lang.code ? 'bg-white text-[#E83E8C] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <OnlineStatusBadge />
          </div>

          <button
            type="button"
            onClick={() => handleNav('/explore')}
            className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#E83E8C] px-4 py-2.5 text-sm font-semibold text-white"
          >
            <span>Plan My Journey</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </header>
  );
}
