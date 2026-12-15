import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { Translations } from '../i18n/translations';

export const OfflineBanner: React.FC<{ t: Translations }> = ({ t }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 rounded-xl border border-amber-700/30 bg-amber-900 text-amber-50 px-4 py-2.5 text-xs font-medium shadow-lg max-w-[92vw]"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-amber-300" />
      <span className="truncate">{t.offlineBanner}</span>
    </div>
  );
};
