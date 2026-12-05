import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  Bus,
  IndianRupee,
  Sparkles,
  TrainFront,
  type LucideIcon,
} from 'lucide-react';
import { AlertBanner } from '@/components/ui';
import { LANGUAGE_OPTIONS, useLanguage } from '@/context/LanguageContext';
import { OfflineQueueBanner } from './OfflineQueueBanner';
import { OnlineStatusBadge, useOnlineStatus } from './OnlineStatusBadge';

export { OnlineStatusBadge, useOnlineStatus };

export type NavTabId = 'stations' | 'interchange' | 'shuttles' | 'fare' | 'assistant';

export type NavAccent = 'pink' | 'purple' | 'aqua';

export interface NavItemConfig {
  id: NavTabId;
  labelKey: 'nav.stations' | 'nav.interchange' | 'nav.shuttles' | 'nav.fare' | 'nav.assistant';
  icon: LucideIcon;
  accent: NavAccent;
}

export const NAV_ITEMS: readonly NavItemConfig[] = [
  { id: 'stations', labelKey: 'nav.stations', icon: TrainFront, accent: 'pink' },
  { id: 'interchange', labelKey: 'nav.interchange', icon: ArrowLeftRight, accent: 'purple' },
  { id: 'shuttles', labelKey: 'nav.shuttles', icon: Bus, accent: 'aqua' },
  { id: 'fare', labelKey: 'nav.fare', icon: IndianRupee, accent: 'pink' },
  { id: 'assistant', labelKey: 'nav.assistant', icon: Sparkles, accent: 'purple' },
] as const;

const ACTIVE_TAB_STYLES: Record<NavAccent, string> = {
  pink: 'border-t-2 border-t-metro-pink bg-metro-pink-tint text-metro-pink-dark md:border-t-0 md:border-b-2 md:border-b-metro-pink',
  purple:
    'border-t-2 border-t-metro-purple bg-metro-purple-tint text-metro-purple-dark md:border-t-0 md:border-b-2 md:border-b-metro-purple',
  aqua: 'border-t-2 border-t-metro-aqua bg-metro-aqua-tint text-metro-aqua-dark md:border-t-0 md:border-b-2 md:border-b-metro-aqua',
};

export interface AppShellProps {
  activeTab: NavTabId;
  onTabChange: (tab: NavTabId) => void;
  children: ReactNode;
  onlineStatusSlot?: ReactNode;
  showOfflineBanner?: boolean;
}

/**
 * Mobile-first responsive shell with EN/MR/HI selector, online/offline badge slot,
 * bottom mobile nav, and tablet/desktop top nav.
 */
export function AppShell({
  activeTab,
  onTabChange,
  children,
  onlineStatusSlot,
  showOfflineBanner = true,
}: AppShellProps) {
  const { language, setLanguage, t } = useLanguage();
  const isOnline = useOnlineStatus();
  const tabRefs = useRef<Partial<Record<NavTabId, HTMLButtonElement | null>>>({});

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % NAV_ITEMS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = NAV_ITEMS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = NAV_ITEMS[nextIndex];
      onTabChange(target.id);
      tabRefs.current[target.id]?.focus();
    }
  };

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-hidden bg-surface-canvas text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-control focus:bg-metro-purple focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {t('nav.skipToContent')}
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-surface-card/95 backdrop-blur">
        {/* Restrained Pune Metro Pink / Purple / Aqua accent bar */}
        <div className="grid h-1 w-full grid-cols-3" aria-hidden="true">
          <span className="bg-metro-pink" />
          <span className="bg-metro-purple" />
          <span className="bg-metro-aqua" />
        </div>

        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-metro-purple text-white shadow-sm"
              aria-hidden="true"
            >
              <TrainFront className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                {t('app.brand')}
              </h1>
              <p className="hidden truncate text-xs text-slate-600 sm:block">{t('app.tagline')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {onlineStatusSlot ?? <OnlineStatusBadge />}

            <div
              role="group"
              aria-label={t('language.groupLabel')}
              className="inline-flex items-center rounded-control border border-slate-200 bg-surface-subtle p-0.5"
            >
              {LANGUAGE_OPTIONS.map((option) => {
                const isSelected = language === option.code;
                return (
                  <button
                    key={option.code}
                    type="button"
                    lang={option.code}
                    aria-pressed={isSelected}
                    aria-label={option.ariaLabel}
                    onClick={() => setLanguage(option.code)}
                    className={`min-h-[44px] min-w-[44px] rounded-[6px] px-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                      isSelected
                        ? 'bg-metro-purple text-white shadow-sm'
                        : 'text-slate-700 hover:bg-surface-card hover:text-slate-900'
                    }`}
                  >
                    {option.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Single responsive nav: fixed bottom bar on mobile (<768px), top nav bar on tablet/desktop (>=768px) */}
      <nav
        aria-label={t('nav.primary')}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-surface-card/95 backdrop-blur md:static md:inset-auto md:z-20 md:border-b md:border-t-0 md:bg-surface-card"
      >
        <div
          role="tablist"
          aria-label={t('nav.primary')}
          className="mx-auto grid w-full max-w-6xl grid-cols-5 md:flex md:items-center md:gap-1.5 md:px-6 md:py-1.5"
        >
          {NAV_ITEMS.map((item, index) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const label = t(item.labelKey);

            return (
              <button
                key={item.id}
                ref={(el) => {
                  tabRefs.current[item.id] = el;
                }}
                id={`tab-${item.id}`}
                role="tab"
                type="button"
                aria-selected={isActive}
                aria-controls={`panel-${item.id}`}
                onClick={() => onTabChange(item.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-semibold leading-tight transition-colors md:min-h-[44px] md:flex-row md:gap-2 md:rounded-control md:px-3.5 md:py-2 md:text-sm ${
                  isActive
                    ? ACTIVE_TAB_STYLES[item.accent]
                    : 'border-t-2 border-t-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 md:border-t-0 md:border-b-2 md:border-b-transparent'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0 sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
                <span className="max-w-full truncate text-center">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-3 pb-24 pt-4 focus:outline-none sm:px-6 sm:pt-6 md:pb-10"
      >
        {showOfflineBanner && !isOnline ? (
          <AlertBanner tone="warning" title={t('status.offlineBannerTitle')} className="mb-4">
            {t('status.offlineBannerBody')}
          </AlertBanner>
        ) : null}
        <OfflineQueueBanner className="mb-4" />
        {children}
      </main>
    </div>
  );
}
