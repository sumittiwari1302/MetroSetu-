import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type AppRoutePath =
  | '/'
  | '/explore'
  | '/interchange'
  | '/shuttles'
  | '/fare-shield'
  | '/assistant'
  | '/about';

export interface JourneyPrefill {
  origin?: string;
  destination?: string;
  travelTime?: string;
  quotedFareInr?: number;
}

interface RouterContextValue {
  path: AppRoutePath;
  prefill: JourneyPrefill;
  navigate: (to: AppRoutePath, nextPrefill?: JourneyPrefill) => void;
  setPrefill: (nextPrefill: JourneyPrefill) => void;
}

const VALID_PATHS: readonly AppRoutePath[] = [
  '/',
  '/explore',
  '/interchange',
  '/shuttles',
  '/fare-shield',
  '/assistant',
  '/about',
];

function normalizePath(pathname: string): AppRoutePath {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  return VALID_PATHS.includes(cleaned as AppRoutePath) ? (cleaned as AppRoutePath) : '/';
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({
  children,
  initialPath,
}: {
  children: ReactNode;
  initialPath?: AppRoutePath;
}) {
  const [path, setPath] = useState<AppRoutePath>(() =>
    initialPath ?? normalizePath(typeof window !== 'undefined' ? window.location.pathname : '/'),
  );
  const [prefill, setPrefill] = useState<JourneyPrefill>({});

  useEffect(() => {
    const handlePopState = () => {
      setPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: AppRoutePath, nextPrefill?: JourneyPrefill) => {
    if (nextPrefill) {
      setPrefill(nextPrefill);
    }
    if (typeof window !== 'undefined' && window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPath(to);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  return (
    <RouterContext.Provider value={{ path, prefill, navigate, setPrefill }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used within a RouterProvider');
  }
  return ctx;
}
