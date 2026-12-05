import { useEffect, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

/**
 * Tracks browser connectivity via `navigator.onLine` and `online`/`offline` window events.
 */
export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export interface OnlineStatusBadgeProps {
  onlineLabel?: string;
  offlineLabel?: string;
  className?: string;
}

/**
 * Header status pill reflecting live browser online/offline state with WCAG AA contrast.
 */
export function OnlineStatusBadge({
  onlineLabel,
  offlineLabel,
  className = '',
}: OnlineStatusBadgeProps) {
  const isOnline = useOnlineStatus();
  const { t } = useLanguage();

  const label = isOnline ? (onlineLabel ?? t('status.online')) : (offlineLabel ?? t('status.offline'));
  const ariaLabel = isOnline ? t('status.onlineAria') : t('status.offlineAria');

  return (
    <span
      role="status"
      aria-live="polite"
      aria-label={ariaLabel}
      data-online={isOnline ? 'true' : 'false'}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold leading-5 transition-colors ${
        isOnline
          ? 'border-emerald-300 bg-emerald-100 text-emerald-900'
          : 'border-amber-300 bg-amber-100 text-amber-950'
      } ${className}`.trim()}
    >
      {isOnline ? (
        <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}
