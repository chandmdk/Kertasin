import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Translations } from '../i18n/translations';

interface Props {
  t: Translations;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<Props> = ({ t, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F4E46]/25 dark:border-[#52A696]/35 bg-[#1F4E46]/8 dark:bg-[#52A696]/12 text-[#1F4E46] dark:text-[#78C7B8] hover:bg-[#1F4E46]/15 dark:hover:bg-[#52A696]/20 transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
          compact ? 'px-3 py-1.5 text-xs font-medium' : 'px-4 py-2 text-sm font-medium'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{t.installApp}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#D8D2C5] dark:border-[#34322E] text-[#1E1D1A] dark:text-[#F2EFE9] hover:bg-[#ECE8DE] dark:hover:bg-[#2A2825] transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
            compact ? 'px-3 py-1.5 text-xs font-medium' : 'px-4 py-2 text-sm font-medium'
          }`}
        >
          <Share className="w-4 h-4 shrink-0" />
          <span>{t.installOnIOS}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-lg font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
                  {t.iosInstallTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t.close}
                  className="min-h-[40px] min-w-[40px] -mt-1 -mr-1 flex items-center justify-center rounded-lg text-[#666258] dark:text-[#A09B90] hover:bg-[#ECE8DE] dark:hover:bg-[#2A2825]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#4E4A42] dark:text-[#C4BFB4]">
                <li>{t.iosInstallStep1}</li>
                <li>{t.iosInstallStep2}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-sm font-medium text-[#F6F4EF] dark:text-[#121917] hover:opacity-90 transition-opacity"
              >
                {t.close}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
