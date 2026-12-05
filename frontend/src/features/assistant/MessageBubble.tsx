import {
  ArrowLeftRight,
  ArrowRight,
  Bus,
  FileWarning,
  IndianRupee,
  Sparkles,
  TrainFront,
  User,
  type LucideIcon,
} from 'lucide-react';
import type { SupportedLanguage } from '@shared/types';
import type {
  AssistantExtractedParams,
  AssistantTargetFeature,
} from '@/api/assistant';
import type { NavTabId } from '@/components/layout';
import { Badge, Button, Card } from '@/components/ui';

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: SupportedLanguage;
  targetFeature?: AssistantTargetFeature;
  extractedParams?: AssistantExtractedParams;
  groundedFactsOnly?: boolean;
}

const FEATURE_ACTION_META: Record<
  Exclude<AssistantTargetFeature, 'assistant'>,
  {
    navTab: NavTabId;
    icon: LucideIcon;
    labels: Record<SupportedLanguage, string>;
  }
> = {
  stations: {
    navTab: 'stations',
    icon: TrainFront,
    labels: {
      en: 'Open Pink Line Stations',
      mr: 'पिंक लाईन स्थानके पहा',
      hi: 'पिंक लाइन स्टेशन खोलें',
    },
  },
  interchange: {
    navTab: 'interchange',
    icon: ArrowLeftRight,
    labels: {
      en: 'Open District Court Guide',
      mr: 'जिल्हा न्यायालय मार्गदर्शक उघडा',
      hi: 'डिस्ट्रिक्ट कोर्ट गाइड खोलें',
    },
  },
  shuttles: {
    navTab: 'shuttles',
    icon: Bus,
    labels: {
      en: 'Find PMPML Shuttles',
      mr: 'पीएमपीएमएल शटल पहा',
      hi: 'पीएमपीएमएल शटल देखें',
    },
  },
  fare: {
    navTab: 'fare',
    icon: IndianRupee,
    labels: {
      en: 'Check Auto Fare',
      mr: 'ऑटो रिक्षा भाडे तपासा',
      hi: 'ऑटो किराया जांचें',
    },
  },
  complaint: {
    navTab: 'fare',
    icon: FileWarning,
    labels: {
      en: 'Open Fare & Complaint Tools',
      mr: 'भाडे व तक्रार साधने उघडा',
      hi: 'किराया व शिकायत टूल खोलें',
    },
  },
};

const GROUNDED_BADGE_LABELS: Record<SupportedLanguage, string> = {
  en: 'Grounded in Verified Data',
  mr: 'सत्यापित डेटावर आधारित',
  hi: 'सत्यापित डेटा पर आधारित',
};

function buildExtractedChips(params?: AssistantExtractedParams): string[] {
  if (!params) return [];
  const chips: string[] = [];

  if (params.stationQuery) chips.push(params.stationQuery);
  if (params.targetLine) chips.push(`${params.targetLine.toUpperCase()} Line`);
  if (params.origin && params.destination) {
    chips.push(`${params.origin} -> ${params.destination}`);
  } else if (params.destination) {
    chips.push(params.destination);
  }
  if (typeof params.distanceKm === 'number') {
    chips.push(`${params.distanceKm} km`);
  }
  if (typeof params.quotedFareInr === 'number') {
    chips.push(`Quoted ₹${params.quotedFareInr}`);
  }
  if (params.isNightTariff) {
    chips.push('Night tariff');
  }

  return chips;
}

export interface MessageBubbleProps {
  message: AssistantChatMessage;
  uiLanguage: SupportedLanguage;
  onActionSelect?: (
    targetFeature: AssistantTargetFeature,
    navTab: NavTabId,
    extractedParams?: AssistantExtractedParams,
  ) => void;
}

/**
 * Accessible chat bubble displaying commuter queries, Devanagari-friendly grounded replies,
 * extracted context pills, and one-tap Action Card routing buttons.
 */
export function MessageBubble({
  message,
  uiLanguage,
  onActionSelect,
}: MessageBubbleProps) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div
          lang={message.language}
          className="flex max-w-[88%] items-start gap-2.5 rounded-card bg-metro-purple px-4 py-3 text-sm leading-relaxed text-white shadow-card sm:max-w-[78%]"
        >
          <span className="min-w-0 break-words">{message.text}</span>
          <User className="mt-0.5 h-4 w-4 shrink-0 opacity-90" aria-hidden="true" />
        </div>
      </div>
    );
  }

  const actionMeta =
    message.targetFeature && message.targetFeature !== 'assistant'
      ? FEATURE_ACTION_META[message.targetFeature]
      : null;
  const ActionIcon = actionMeta?.icon;
  const extractedChips = buildExtractedChips(message.extractedParams);
  const displayLang = message.language ?? uiLanguage;

  return (
    <div className="flex justify-start">
      <Card tone="purple" padding="md" className="w-full max-w-[94%] sm:max-w-[84%]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-metro-purple-dark">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>MetroSetu Assistant</span>
            </div>
            {message.groundedFactsOnly ? (
              <Badge variant="verified">{GROUNDED_BADGE_LABELS[displayLang]}</Badge>
            ) : null}
          </div>

          <p
            lang={displayLang}
            className="break-words text-sm leading-relaxed text-slate-900 sm:text-base"
          >
            {message.text}
          </p>

          {extractedChips.length > 0 ? (
            <div className="flex flex-wrap gap-1.5" aria-label="Extracted details">
              {extractedChips.map((chip) => (
                <Badge key={chip} variant="neutral" showIcon={false}>
                  {chip}
                </Badge>
              ))}
            </div>
          ) : null}

          {actionMeta && ActionIcon && message.targetFeature ? (
            <div className="pt-1">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  onActionSelect?.(
                    message.targetFeature!,
                    actionMeta.navTab,
                    message.extractedParams,
                  )
                }
              >
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <ActionIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{actionMeta.labels[uiLanguage]}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </span>
              </Button>
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
