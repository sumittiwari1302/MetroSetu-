import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, Sparkles, WifiOff } from 'lucide-react';
import type { SupportedLanguage } from '@shared/types';
import {
  AssistantApiError,
  queryAssistant,
  type AssistantExtractedParams,
  type AssistantTargetFeature,
} from '@/api/assistant';
import { enqueue, isNetworkFailure } from '@/lib/offlineQueue';
import { useOnlineStatus, type NavTabId } from '@/components/layout';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
  LoadingSkeleton,
} from '@/components/ui';
import { useLanguage } from '@/context/LanguageContext';
import { SnapSpeakPanel } from '@/features/multimodal/SnapSpeakPanel';
import type { ConfirmedExtractionPayload } from '@/features/multimodal/ExtractionConfirmModal';
import { MessageBubble, type AssistantChatMessage } from './MessageBubble';

interface SamplePromptChip {
  id: string;
  language: SupportedLanguage;
  badge: string;
  text: string;
}

const SAMPLE_PROMPTS: readonly SamplePromptChip[] = [
  {
    id: 'prompt-en-station',
    language: 'en',
    badge: 'EN',
    text: 'Does Pink Line stop at Shivaji Nagar?',
  },
  {
    id: 'prompt-mr-interchange',
    language: 'mr',
    badge: 'MR',
    text: 'District Court la line kashi change karaychi?',
  },
  {
    id: 'prompt-mr-devanagari',
    language: 'mr',
    badge: 'मराठी',
    text: 'जिल्हा न्यायालयातून पर्पल लाईनला कसे जायचे?',
  },
  {
    id: 'prompt-hi-shuttle',
    language: 'hi',
    badge: 'हिन्दी',
    text: 'वाकड चौक से अकुर्डी के लिए शटल कौनसी है?',
  },
  {
    id: 'prompt-en-fare',
    language: 'en',
    badge: 'EN',
    text: 'Auto driver asking ₹120 for 3.5 km',
  },
] as const;

const COPY: Record<
  SupportedLanguage,
  {
    title: string;
    subtitle: string;
    promptsHeading: string;
    inputLabel: string;
    inputPlaceholder: string;
    sendButton: string;
    loadingLabel: string;
    emptyTitle: string;
    emptyBody: string;
    offlineTitle: string;
    offlineBody: string;
    rateLimitTitle: string;
    errorTitle: string;
    retryLabel: string;
  }
> = {
  en: {
    title: 'Multilingual Gemini Assistant',
    subtitle:
      'Ask in English, Marathi, Hindi, or code-mixed text. Replies are grounded on verified MetroSetu datasets.',
    promptsHeading: 'Try a sample question',
    inputLabel: 'Ask MetroSetu Assistant',
    inputPlaceholder: 'e.g. District Court la line kashi change karaychi?',
    sendButton: 'Ask',
    loadingLabel: 'Checking verified transit guide',
    emptyTitle: 'Ask about stations, interchange, shuttles, or auto fares',
    emptyBody:
      'Tap a sample question above or type your own query to get a verified reply and one-tap Action Card shortcut.',
    offlineTitle: 'Assistant unavailable offline',
    offlineBody:
      'You are offline. Live AI queries require an internet connection, while Stations, Interchange, Shuttles, and Auto Fare tabs remain available using cached data.',
    rateLimitTitle: 'Too many requests',
    errorTitle: 'Assistant unavailable',
    retryLabel: 'Try again',
  },
  mr: {
    title: 'बहुभाषिक जेमिनी मदतनीस',
    subtitle:
      'इंग्रजी, मराठी, हिंदी किंवा मिश्र भाषेत प्रश्न विचारा. उत्तरे सत्यापित मेट्रोसेतू डेटावर आधारित आहेत.',
    promptsHeading: 'नमुना प्रश्न वापरून पहा',
    inputLabel: 'मेट्रोसेतू मदतनीसला विचारा',
    inputPlaceholder: 'उदा. District Court la line kashi change karaychi?',
    sendButton: 'विचारा',
    loadingLabel: 'सत्यापित प्रवास माहिती तपासत आहे',
    emptyTitle: 'स्थानके, अदलाबदल, शटल किंवा रिक्षा भाड्याबद्दल विचारा',
    emptyBody:
      'वरील नमुना प्रश्न निवडा किंवा तुमचा प्रश्न टाइप करा आणि थेट कृती कार्ड शॉर्टकट मिळवा.',
    offlineTitle: 'ऑफलाइन मोडमध्ये मदतनीस उपलब्ध नाही',
    offlineBody:
      'तुम्ही ऑफलाइन आहात. थेट AI प्रश्नांसाठी इंटरनेट आवश्यक आहे; स्थानके, अदलाबदल आणि शटल माहिती कॅश केलेल्या डेटासह उपलब्ध आहे.',
    rateLimitTitle: 'जास्त विनंत्या झाल्या आहेत',
    errorTitle: 'मदतनीस उपलब्ध नाही',
    retryLabel: 'पुन्हा प्रयत्न करा',
  },
  hi: {
    title: 'बहुभाषी जेमिनी सहायक',
    subtitle:
      'अंग्रेज़ी, मराठी, हिन्दी या मिश्र भाषा में पूछें। उत्तर सत्यापित मेट्रोसेतु डेटा पर आधारित हैं।',
    promptsHeading: 'नमूना प्रश्न आज़माएं',
    inputLabel: 'मेट्रोसेतु सहायक से पूछें',
    inputPlaceholder: 'जैसे: District Court la line kashi change karaychi?',
    sendButton: 'पूछें',
    loadingLabel: 'सत्यापित ट्रांज़िट जानकारी जांची जा रही है',
    emptyTitle: 'स्टेशन, इंटरचेंज, शटल या ऑटो किराए के बारे में पूछें',
    emptyBody:
      'ऊपर दिया गया नमूना प्रश्न चुनें या अपना सवाल लिखें और सीधे एक्शन कार्ड शॉर्टकट पाएं।',
    offlineTitle: 'ऑफ़लाइन मोड में सहायक उपलब्ध नहीं है',
    offlineBody:
      'आप ऑफ़लाइन हैं। लाइव AI प्रश्नों के लिए इंटरनेट आवश्यक है, जबकि स्टेशन, इंटरचेंज और शटल टैब कैश्ड डेटा के साथ उपलब्ध हैं।',
    rateLimitTitle: 'अधिक अनुरोध सीमा',
    errorTitle: 'सहायक उपलब्ध नहीं है',
    retryLabel: 'पुनः प्रयास करें',
  },
};

export interface AssistantPanelProps {
  onNavigate?: (tab: NavTabId) => void;
  onFeatureAction?: (
    targetFeature: AssistantTargetFeature,
    extractedParams?: AssistantExtractedParams,
  ) => void;
}

/**
 * Multilingual Gemini Assistant panel calling POST /api/assistant/query with quick-prompt
 * chips, grounded MessageBubble replies, and one-tap Action Card navigation.
 */
export function AssistantPanel({ onNavigate, onFeatureAction }: AssistantPanelProps) {
  const { language } = useLanguage();
  const isOnline = useOnlineStatus();
  const copy = COPY[language];

  const [queryText, setQueryText] = useState('');
  const [messages, setMessages] = useState<AssistantChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorState, setErrorState] = useState<{
    title: string;
    message: string;
    lastQuery: string;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messageCounterRef = useRef(0);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const submitQuery = useCallback(
    async (rawQuery: string, queryLanguage: SupportedLanguage = language, appendUser = true) => {
      const trimmed = rawQuery.trim();
      if (!trimmed) {
        return;
      }

      if (!isOnline) {
        await enqueue(
          'assistant_query',
          { query: trimmed, language: queryLanguage },
          trimmed
        );
        if (appendUser) {
          messageCounterRef.current += 1;
          setMessages((prev) => [
            ...prev,
            {
              id: `msg-user-${messageCounterRef.current}`,
              role: 'user',
              text: trimmed,
              language: queryLanguage,
            },
            {
              id: `msg-queued-${messageCounterRef.current}`,
              role: 'assistant',
              text: 'Saved for when online. Your query will be retried once reconnected.',
              language: queryLanguage,
            },
          ]);
          setQueryText('');
        }
        return;
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      if (appendUser) {
        messageCounterRef.current += 1;
        const userMessage: AssistantChatMessage = {
          id: `msg-user-${messageCounterRef.current}`,
          role: 'user',
          text: trimmed,
          language: queryLanguage,
        };
        setMessages((prev) => [...prev, userMessage]);
        setQueryText('');
      }

      setIsLoading(true);
      setErrorState(null);

      try {
        const result = await queryAssistant({
          query: trimmed,
          language: queryLanguage,
          signal: controller.signal,
        });

        messageCounterRef.current += 1;
        const assistantMessage: AssistantChatMessage = {
          id: `msg-assistant-${messageCounterRef.current}`,
          role: 'assistant',
          text: result.reply,
          language: result.language,
          targetFeature: result.targetFeature,
          extractedParams: result.extractedParams,
          groundedFactsOnly: result.groundedFactsOnly,
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }

        if (error instanceof AssistantApiError) {
          if (error.fallback) {
            messageCounterRef.current += 1;
            setMessages((prev) => [
              ...prev,
              {
                id: `msg-fallback-${messageCounterRef.current}`,
                role: 'assistant',
                text: error.fallback!.reply,
                language: error.fallback!.language,
                targetFeature: error.fallback!.targetFeature,
                extractedParams: error.fallback!.extractedParams,
                groundedFactsOnly: error.fallback!.groundedFactsOnly,
              },
            ]);
            return;
          }

          setErrorState({
            title: error.isRateLimited ? copy.rateLimitTitle : copy.errorTitle,
            message: error.message,
            lastQuery: trimmed,
          });
          return;
        }

        if (isNetworkFailure(error)) {
          await enqueue(
            'assistant_query',
            { query: trimmed, language: queryLanguage },
            trimmed
          );
          setErrorState({
            title: 'Saved for when online',
            message:
              'Network unavailable. Your query was saved in the offline queue for retry.',
            lastQuery: trimmed,
          });
          return;
        }

        setErrorState({
          title: copy.errorTitle,
          message:
            error instanceof Error
              ? error.message
              : 'Unable to reach the assistant right now.',
          lastQuery: trimmed,
        });
      } finally {
        setIsLoading(false);
      }
    },
    [copy.errorTitle, copy.rateLimitTitle, isOnline, language],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitQuery(queryText, language, true);
  };

  const handleChipClick = (chip: SamplePromptChip) => {
    void submitQuery(chip.text, chip.language, true);
  };

  const handleRetry = () => {
    if (!errorState) return;
    void submitQuery(errorState.lastQuery, language, false);
  };

  const handleActionSelect = (
    targetFeature: AssistantTargetFeature,
    navTab: NavTabId,
    extractedParams?: AssistantExtractedParams,
  ) => {
    onFeatureAction?.(targetFeature, extractedParams);
    onNavigate?.(navTab);
  };

  const handleSnapSpeakConfirm = (payload: ConfirmedExtractionPayload) => {
    if (payload.transcript) {
      setQueryText(payload.transcript);
    }
    if (payload.target === 'station_search') {
      handleActionSelect('stations', 'stations', {
        stationQuery: payload.stationName ?? payload.transcript,
      });
      return;
    }
    if (payload.target === 'auto_fare') {
      handleActionSelect('fare', 'fare', {
        quotedFareInr: payload.meterFareInr,
      });
      return;
    }
    handleActionSelect('complaint', 'fare', {
      quotedFareInr: payload.meterFareInr,
    });
  };

  return (
    <div className="space-y-4">
      <Card tone="purple" padding="lg">
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-metro-purple-tint text-metro-purple-dark"
                aria-hidden="true"
              >
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-slate-900 sm:text-xl">{copy.title}</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">{copy.subtitle}</p>
              </div>
            </div>
            <Badge variant="purple" showIcon={false}>
              EN / मराठी / हिन्दी
            </Badge>
          </div>

          {!isOnline ? (
            <AlertBanner
              tone="warning"
              title={copy.offlineTitle}
              action={
                <WifiOff className="h-4 w-4 text-amber-900" aria-hidden="true" />
              }
            >
              {copy.offlineBody}
            </AlertBanner>
          ) : null}

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              {copy.promptsHeading}
            </p>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_PROMPTS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  lang={chip.language}
                  disabled={isLoading || !isOnline}
                  onClick={() => handleChipClick(chip)}
                  className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-control border border-slate-300 bg-surface-card px-3 py-2 text-left text-xs font-medium text-slate-800 transition-colors hover:border-metro-purple hover:bg-metro-purple-tint/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-metro-purple disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
                >
                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {chip.badge}
                  </span>
                  <span className="break-words">{chip.text}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <Input
                label={copy.inputLabel}
                placeholder={copy.inputPlaceholder}
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                disabled={isLoading || !isOnline}
                maxLength={500}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={isLoading}
              disabled={isLoading || !isOnline || queryText.trim().length === 0}
              className="sm:shrink-0"
            >
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{copy.sendButton}</span>
              </span>
            </Button>
          </form>
        </div>
      </Card>

      <SnapSpeakPanel
        onApplyConfirmed={handleSnapSpeakConfirm}
        disabled={!isOnline}
        showOfflineBanner={false}
      />

      <div aria-live="polite" className="space-y-3">
        {messages.length === 0 && !isLoading && !errorState ? (
          <Card className="border-dashed bg-surface-subtle/60 text-center" padding="lg">
            <h3 className="text-base font-semibold text-slate-900">{copy.emptyTitle}</h3>
            <p className="mx-auto mt-1 max-w-xl text-sm leading-6 text-slate-600">
              {copy.emptyBody}
            </p>
          </Card>
        ) : null}

        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            uiLanguage={language}
            onActionSelect={handleActionSelect}
          />
        ))}

        {isLoading ? <LoadingSkeleton lines={3} label={copy.loadingLabel} /> : null}

        {errorState ? (
          <ErrorState
            title={errorState.title}
            message={errorState.message}
            retryLabel={copy.retryLabel}
            onRetry={isOnline ? handleRetry : undefined}
          />
        ) : null}
      </div>
    </div>
  );
}
