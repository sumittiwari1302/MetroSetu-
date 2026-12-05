import { Suspense, useState, type ComponentType } from 'react';
import {
  ArrowLeftRight,
  Bus,
  ChevronRight,
  IndianRupee,
  Sparkles,
  TrainFront,
  type LucideIcon,
} from 'lucide-react';
import { StationExplorer } from '@/features/stations/StationExplorer';
import { ShuttleDiscovery } from '@/features/shuttles/ShuttleDiscovery';
import { InterchangeNavigator } from '@/features/interchange/InterchangeNavigator';
import type { AutoFareResult } from '@shared/types';
import { AutoFareShield } from '@/features/fare/AutoFareShield';
import { ComplaintDraftPanel } from '@/features/complaints/ComplaintDraftPanel';
import { AssistantPanel } from '@/features/assistant/AssistantPanel';
import { AppShell, type NavTabId } from '@/components/layout';
import { Badge, Button, Card, LoadingSkeleton, type CardTone } from '@/components/ui';
import { useLanguage, type TranslationKey } from '@/context/LanguageContext';

export interface FeatureSlotProps {
  onNavigate: (tab: NavTabId) => void;
}

interface ModuleSlotMeta {
  id: NavTabId;
  tone: CardTone;
  icon: LucideIcon;
  navLabelKey: TranslationKey;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
}

const MODULE_SLOTS: readonly ModuleSlotMeta[] = [
  {
    id: 'stations',
    tone: 'pink',
    icon: TrainFront,
    navLabelKey: 'nav.stations',
    titleKey: 'module.stations.title',
    descriptionKey: 'module.stations.description',
  },
  {
    id: 'interchange',
    tone: 'purple',
    icon: ArrowLeftRight,
    navLabelKey: 'nav.interchange',
    titleKey: 'module.interchange.title',
    descriptionKey: 'module.interchange.description',
  },
  {
    id: 'shuttles',
    tone: 'aqua',
    icon: Bus,
    navLabelKey: 'nav.shuttles',
    titleKey: 'module.shuttles.title',
    descriptionKey: 'module.shuttles.description',
  },
  {
    id: 'fare',
    tone: 'pink',
    icon: IndianRupee,
    navLabelKey: 'nav.fare',
    titleKey: 'module.fare.title',
    descriptionKey: 'module.fare.description',
  },
  {
    id: 'assistant',
    tone: 'purple',
    icon: Sparkles,
    navLabelKey: 'nav.assistant',
    titleKey: 'module.assistant.title',
    descriptionKey: 'module.assistant.description',
  },
] as const;

const SLOT_BY_ID: Record<NavTabId, ModuleSlotMeta> = {
  stations: MODULE_SLOTS[0],
  interchange: MODULE_SLOTS[1],
  shuttles: MODULE_SLOTS[2],
  fare: MODULE_SLOTS[3],
  assistant: MODULE_SLOTS[4],
};

function DefaultFeatureSlot({ tabId }: { tabId: NavTabId }) {
  const { t } = useLanguage();
  const meta = SLOT_BY_ID[tabId];
  const Icon = meta.icon;

  return (
    <Card tone={meta.tone} padding="lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-surface-subtle text-slate-800"
            aria-hidden="true"
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900 sm:text-xl">
              {t(meta.titleKey)}
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">{t(meta.descriptionKey)}</p>
          </div>
        </div>
        <Badge variant={meta.tone === 'default' ? 'neutral' : meta.tone} showIcon={false}>
          {t('dashboard.slotReady')}
        </Badge>
      </div>
    </Card>
  );
}

function createDefaultSlot(tabId: NavTabId): ComponentType<FeatureSlotProps> {
  function DefaultSlotComponent() {
    return <DefaultFeatureSlot tabId={tabId} />;
  }
  DefaultSlotComponent.displayName = `DefaultFeatureSlot(${tabId})`;
  return DefaultSlotComponent;
}

function ShuttleSlot({ onNavigate }: FeatureSlotProps) {
  return <ShuttleDiscovery onFallbackToAutoFare={() => onNavigate('fare')} />;
}

/**
 * Modular slot registry so each developer can swap in a `React.lazy(() => import(...))`
 * feature panel independently without editing AppShell or sibling slots.
 */
function FarePanel() {
  const [complaintFareResult, setComplaintFareResult] =
    useState<AutoFareResult | null>(null);

  return (
    <div className="space-y-6">
      <AutoFareShield onDraftComplaint={setComplaintFareResult} />
      {complaintFareResult && (
        <ComplaintDraftPanel
          initialFareResult={complaintFareResult}
          onClose={() => setComplaintFareResult(null)}
        />
      )}
    </div>
  );
}

const DEFAULT_PANELS: Record<NavTabId, ComponentType<FeatureSlotProps>> = {
  stations: StationExplorer,
  interchange: InterchangeNavigator,
  shuttles: ShuttleSlot,
  fare: FarePanel,
  assistant: AssistantPanel,
};

export interface DashboardProps {
  initialTab?: NavTabId;
  panels?: Partial<Record<NavTabId, ComponentType<FeatureSlotProps>>>;
}

/**
 * Unified commuter Action Card dashboard hosting lazy/modular feature panel slots.
 */
export function Dashboard({ initialTab = 'stations', panels }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<NavTabId>(initialTab);
  const { t } = useLanguage();

  const ActivePanel = panels?.[activeTab] ?? DEFAULT_PANELS[activeTab];

  return (
    <AppShell activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-6">
        <section aria-labelledby="dashboard-heading">
          <h2 id="dashboard-heading" className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {t('dashboard.heading')}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">{t('dashboard.subtitle')}</p>
        </section>

        <section
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="min-w-0"
        >
          <Suspense fallback={<LoadingSkeleton lines={4} label={t('dashboard.loading')} />}>
            <ActivePanel onNavigate={setActiveTab} />
          </Suspense>
        </section>

        <section aria-labelledby="quick-action-cards-heading" className="space-y-3">
          <h3
            id="quick-action-cards-heading"
            className="text-sm font-semibold uppercase tracking-wide text-slate-700"
          >
            {t('dashboard.quickSwitch')}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MODULE_SLOTS.map((slot) => {
              const Icon = slot.icon;
              const isCurrent = slot.id === activeTab;

              return (
                <Card
                  key={slot.id}
                  tone={slot.tone}
                  interactive
                  padding="md"
                  className={isCurrent ? 'ring-2 ring-metro-purple/40' : ''}
                >
                  <div className="flex h-full flex-col justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-surface-subtle text-slate-800"
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-slate-900">
                          {t(slot.titleKey)}
                        </h4>
                        <p className="mt-1 text-xs leading-5 text-slate-600">
                          {t(slot.descriptionKey)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Badge variant={slot.tone === 'default' ? 'neutral' : slot.tone} showIcon={false}>
                        {t(slot.navLabelKey)}
                      </Badge>
                      <Button
                        variant={isCurrent ? 'primary' : 'outline'}
                        size="sm"
                        aria-current={isCurrent ? 'true' : undefined}
                        onClick={() => setActiveTab(slot.id)}
                      >
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span>{t('dashboard.openTab')}</span>
                          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </span>
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
