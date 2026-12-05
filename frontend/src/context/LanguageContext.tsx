import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { SupportedLanguage } from '@shared/types';

export type { SupportedLanguage };

export interface LanguageOption {
  code: SupportedLanguage;
  shortLabel: string;
  nativeName: string;
  ariaLabel: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: 'en', shortLabel: 'EN', nativeName: 'English', ariaLabel: 'Switch language to English' },
  { code: 'mr', shortLabel: 'मराठी', nativeName: 'मराठी', ariaLabel: 'भाषा मराठी निवडा' },
  { code: 'hi', shortLabel: 'हिन्दी', nativeName: 'हिन्दी', ariaLabel: 'भाषा हिन्दी चुनें' },
] as const;

const STORAGE_KEY = 'metrosetu.language';

const TRANSLATIONS = {
  en: {
    'app.brand': 'MetroSetu Pune',
    'app.tagline': 'Pune Metro Commuter Companion',
    'nav.primary': 'Primary commuter navigation',
    'nav.skipToContent': 'Skip to main content',
    'nav.stations': 'Stations',
    'nav.interchange': 'Interchange',
    'nav.shuttles': 'Shuttles',
    'nav.fare': 'Auto Fare',
    'nav.assistant': 'Assistant',
    'language.groupLabel': 'Language selector',
    'status.online': 'Online',
    'status.onlineAria': 'Network status: Online',
    'status.offline': 'Offline Mode',
    'status.offlineAria': 'Network status: Offline Mode — Using cached verified data',
    'status.offlineBannerTitle': 'Offline Mode — Using cached verified data',
    'status.offlineBannerBody':
      'Stations, District Court guide, Shuttles, and Auto Fare use cached verified static data (not live tracking). Gemini AI and Snap + Speak are unavailable offline.',
    'dashboard.heading': 'Commuter Action Hub',
    'dashboard.subtitle':
      'Switch between Pink Line stations, District Court interchange, PMPML shuttles, auto fares, and AI help.',
    'dashboard.quickSwitch': 'Quick Action Cards',
    'dashboard.loading': 'Loading commuter module',
    'dashboard.slotReady': 'Module Slot Ready',
    'dashboard.openTab': 'Open module',
    'module.stations.title': 'Pink Line Station Intelligence',
    'module.stations.description':
      'Search Pune Metro Line 3 stations, check operational vs. skipped stops, and view verified alternatives.',
    'module.interchange.title': 'District Court Interchange Guide',
    'module.interchange.description':
      'Step-by-step accessible transfer directions between Purple, Aqua, and Pink Line concourses.',
    'module.shuttles.title': 'Last-Mile Shuttle Discovery',
    'module.shuttles.description':
      'Find verified PMPML feeder buses, routes, frequencies, and first/last bus timings from your station.',
    'module.fare.title': 'Auto Fare Shield',
    'module.fare.description':
      'Calculate official Pune RTO auto-rickshaw meter fares including night tariff and waiting charges.',
    'module.assistant.title': 'Multilingual Gemini Assistant',
    'module.assistant.description':
      'Ask metro, shuttle, fare, or grievance questions in English, Marathi, or Hindi.',
  },
  mr: {
    'app.brand': 'MetroSetu Pune',
    'app.tagline': 'पुणे मेट्रो प्रवासी साथी',
    'nav.primary': 'मुख्य प्रवासी नेव्हिगेशन',
    'nav.skipToContent': 'मुख्य मजकुराकडे जा',
    'nav.stations': 'स्थानके',
    'nav.interchange': 'अदलाबदल',
    'nav.shuttles': 'शटल',
    'nav.fare': 'रिक्षा भाडे',
    'nav.assistant': 'मदतनीस',
    'language.groupLabel': 'भाषा निवडा',
    'status.online': 'ऑनलाइन',
    'status.onlineAria': 'नेटवर्क स्थिती: ऑनलाइन',
    'status.offline': 'ऑफलाइन मोड',
    'status.offlineAria': 'ऑफलाइन मोड — कॅश केलेला सत्यापित डेटा वापरत आहे',
    'status.offlineBannerTitle': 'ऑफलाइन मोड — कॅश केलेला सत्यापित डेटा',
    'status.offlineBannerBody':
      'स्थानके, जिल्हा न्यायालय मार्गदर्शक, शटल आणि रिक्षा भाडे कॅश केलेल्या सत्यापित डेटावर सुरू आहेत. जेमिनी AI आणि Snap + Speak ऑफलाइन उपलब्ध नाहीत.',
    'dashboard.heading': 'प्रवासी कृती केंद्र',
    'dashboard.subtitle':
      'पिंक लाईन स्थानके, जिल्हा न्यायालय अदलाबदल, पीएमपीएमएल शटल, रिक्षा भाडे आणि AI मदतनीस निवडा.',
    'dashboard.quickSwitch': 'झटपट कृती कार्ड्स',
    'dashboard.loading': 'प्रवासी विभाग लोड होत आहे',
    'dashboard.slotReady': 'विभाग जोडणी तयार',
    'dashboard.openTab': 'विभाग उघडा',
    'module.stations.title': 'पिंक लाईन स्थानक माहिती',
    'module.stations.description':
      'पुणे मेट्रो मार्ग ३ स्थानके शोधा, सुरू किंवा वगळलेली स्थानके तपासा आणि पर्यायी थांबे पहा.',
    'module.interchange.title': 'जिल्हा न्यायालय अदलाबदल मार्गदर्शक',
    'module.interchange.description':
      'पर्पल, अ‍ॅक्वा आणि पिंक लाईन दरम्यान सोप्या व सुलभ पायऱ्यांचे मार्गदर्शन पहा.',
    'module.shuttles.title': 'लास्ट-माईल शटल शोध',
    'module.shuttles.description':
      'तुमच्या स्थानकापासून सत्यापित पीएमपीएमएल फीडर बस, मार्ग, वारंवारता आणि वेळा पहा.',
    'module.fare.title': 'ऑटो रिक्षा भाडे सुरक्षा',
    'module.fare.description':
      'रात्रीचे दर आणि प्रतीक्षा शुल्कासह अधिकृत पुणे आरटीओ मीटर रिक्षा भाडे मोजा.',
    'module.assistant.title': 'बहुभाषिक जेमिनी मदतनीस',
    'module.assistant.description':
      'मेट्रो, शटल, भाडे किंवा तक्रारीबद्दल इंग्रजी, मराठी किंवा हिंदीमध्ये प्रश्न विचारा.',
  },
  hi: {
    'app.brand': 'MetroSetu Pune',
    'app.tagline': 'पुणे मेट्रो यात्री साथी',
    'nav.primary': 'मुख्य यात्री नेविगेशन',
    'nav.skipToContent': 'मुख्य सामग्री पर जाएँ',
    'nav.stations': 'स्टेशन',
    'nav.interchange': 'इंटरचेंज',
    'nav.shuttles': 'शटल',
    'nav.fare': 'ऑटो किराया',
    'nav.assistant': 'सहायक',
    'language.groupLabel': 'भाषा चुनें',
    'status.online': 'ऑनलाइन',
    'status.onlineAria': 'नेटवर्क स्थिति: ऑनलाइन',
    'status.offline': 'ऑफ़लाइन मोड',
    'status.offlineAria': 'ऑफ़लाइन मोड — कैश्ड सत्यापित डेटा उपयोग में',
    'status.offlineBannerTitle': 'ऑफ़लाइन मोड — कैश्ड सत्यापित डेटा',
    'status.offlineBannerBody':
      'स्टेशन, डिस्ट्रिक्ट कोर्ट गाइड, शटल और ऑटो किराया कैश्ड सत्यापित स्थिर डेटा पर चल रहे हैं। जेमिनी AI और Snap + Speak ऑफ़लाइन उपलब्ध नहीं हैं।',
    'dashboard.heading': 'यात्री एक्शन हब',
    'dashboard.subtitle':
      'पिंक लाइन स्टेशन, डिस्ट्रिक्ट कोर्ट इंटरचेंज, पीएमपीएमएल शटल, ऑटो किराया और AI सहायता के बीच स्विच करें।',
    'dashboard.quickSwitch': 'त्वरित एक्शन कार्ड',
    'dashboard.loading': 'यात्री मॉड्यूल लोड हो रहा है',
    'dashboard.slotReady': 'मॉड्यूल स्लॉट तैयार',
    'dashboard.openTab': 'मॉड्यूल खोलें',
    'module.stations.title': 'पिंक लाइन स्टेशन जानकारी',
    'module.stations.description':
      'पुणे मेट्रो लाइन 3 स्टेशन खोजें, चालू या छोड़े गए स्टॉप देखें और सत्यापित विकल्प जानें।',
    'module.interchange.title': 'डिस्ट्रिक्ट कोर्ट इंटरचेंज गाइड',
    'module.interchange.description':
      'पर्पल, एक्वा और पिंक लाइन कॉनकोर्स के बीच सुगम चरण-दर-चरण ट्रांसफ़र निर्देश देखें।',
    'module.shuttles.title': 'लास्ट-माइल शटल खोज',
    'module.shuttles.description':
      'अपने स्टेशन से सत्यापित पीएमपीएमएल फीडर बसें, रूट, आवृत्ति और पहली/आखिरी बस का समय देखें।',
    'module.fare.title': 'ऑटो किराया सुरक्षा',
    'module.fare.description':
      'रात्रि शुल्क और प्रतीक्षा शुल्क सहित आधिकारिक पुणे आरटीओ ऑटो-रिक्शा मीटर किराया गणना करें।',
    'module.assistant.title': 'बहुभाषी जेमिनी सहायक',
    'module.assistant.description':
      'मेट्रो, शटल, किराया या शिकायत से जुड़े प्रश्न अंग्रेज़ी, मराठी या हिंदी में पूछें।',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

export interface LanguageContextValue {
  language: SupportedLanguage;
  setLanguage: (language: SupportedLanguage) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

function readStoredLanguage(): SupportedLanguage {
  if (typeof window === 'undefined') {
    return 'en';
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'mr' || stored === 'hi') {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  return 'en';
}

export interface LanguageProviderProps {
  children: ReactNode;
  initialLanguage?: SupportedLanguage;
}

/**
 * Provides lightweight EN/MR/HI UI localization and updates `<html lang>` for Devanagari typography.
 */
export function LanguageProvider({ children, initialLanguage }: LanguageProviderProps) {
  const [language, setLanguageState] = useState<SupportedLanguage>(
    () => initialLanguage ?? readStoredLanguage(),
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((next: SupportedLanguage) => {
    setLanguageState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage access errors in restricted contexts.
      }
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey) => TRANSLATIONS[language][key] ?? TRANSLATIONS.en[key],
    [language],
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
    }),
    [language, setLanguage, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/**
 * Access current language, language setter, and UI label translator.
 */
export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
