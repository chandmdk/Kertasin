import React, { useState } from 'react';
import { Globe, Moon, PenTool, FileText, Sparkles, Cloud, Sun } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import { PWAInstallButton } from './PWAInstallButton';
import type { Translations } from '../i18n/translations';
import type { LanguageCode, ThemeMode } from '../types/notebook';

interface Props {
  t: Translations;
  theme: ThemeMode;
  language: LanguageCode;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
}

export const SignInScreen: React.FC<Props> = ({
  t,
  theme,
  language,
  onToggleTheme,
  onToggleLanguage,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F4EF] dark:bg-[#141413] text-[#1E1D1A] dark:text-[#F2EFE9]">
      {/* Clean 3-zone top bar */}
      <header className="w-full border-b border-[#E4E0D6] dark:border-[#262522] bg-[#FDFCF9]/85 dark:bg-[#1A1917]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-xl font-semibold tracking-tight whitespace-nowrap shrink-0">
            {t.appName}
          </span>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#ECE8DE] dark:hover:bg-[#272522] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              aria-label={t.languageSwitch}
            >
              <Globe className="w-4 h-4" />
              <span>{language === 'id' ? 'ID' : 'EN'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[40px] min-w-[40px] rounded-xl text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#ECE8DE] dark:hover:bg-[#272522] transition-colors inline-flex items-center justify-center shrink-0"
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <PWAInstallButton t={t} compact />
          </div>
        </div>
      </header>

      {/* Main editorial split */}
      <main className="flex-1 flex items-center">
        <div className="w-full max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-7">
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-wide text-[#1F4E46] dark:text-[#52A696]">
                {t.tagline}
              </p>
              <h1
                className="font-display text-3xl sm:text-5xl font-semibold leading-[1.12] tracking-tight text-[#1E1D1A] dark:text-[#F2EFE9]"
                style={{ textWrap: 'balance' }}
              >
                {t.signInTitle}
              </h1>
              <p className="text-base sm:text-lg leading-relaxed text-[#5C584F] dark:text-[#ACA69B] max-w-xl">
                {t.signInSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleLogin}
                disabled={loading}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#101917] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-3 hover:opacity-92 active:scale-[0.99] transition-all disabled:opacity-60 whitespace-nowrap"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1H12v2.92h5.35c-.23 1.24-.94 2.29-2 2.99v2.48h3.24c1.9-1.75 2.99-4.32 2.99-7.38 0-.68-.06-1.35-.23-2.01z"
                  />
                  <path
                    fill="currentColor"
                    opacity="0.85"
                    d="M12 22c2.7 0 4.96-.9 6.62-2.43l-3.24-2.48c-.9.6-2.04.96-3.38.96-2.6 0-4.8-1.75-5.59-4.11H3.07v2.56C4.72 19.77 8.1 22 12 22z"
                  />
                  <path
                    fill="currentColor"
                    opacity="0.7"
                    d="M6.41 13.94A5.99 5.99 0 0 1 6.1 12c0-.67.12-1.33.31-1.94V7.5H3.07A9.99 9.99 0 0 0 2 12c0 1.61.39 3.14 1.07 4.5l3.34-2.56z"
                  />
                  <path
                    fill="currentColor"
                    opacity="0.9"
                    d="M12 5.95c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 2.95 14.69 2 12 2 8.1 2 4.72 4.23 3.07 7.5l3.34 2.56C7.2 7.7 9.4 5.95 12 5.95z"
                  />
                </svg>
                <span>{loading ? t.signingIn : t.signInWithGoogle}</span>
              </button>
              <PWAInstallButton t={t} />
            </div>

            {errorMsg && (
              <p className="text-sm text-red-700 dark:text-red-400" role="alert">
                {errorMsg}
              </p>
            )}

            {/* Clean unboxed feature list with hairline top divider */}
            <div className="pt-6 border-t border-[#E4E0D6] dark:border-[#2A2925] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-[#4F4B43] dark:text-[#B5B0A4]">
              <div className="flex items-center gap-2.5">
                <PenTool className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696] shrink-0" />
                <span>{t.featureStylus}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696] shrink-0" />
                <span>{t.featurePdf}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696] shrink-0" />
                <span>{t.featureOcr}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Cloud className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696] shrink-0" />
                <span>{t.featureCloud}</span>
              </div>
            </div>
          </div>

          {/* Tactile Stationery Book Cover Showcase */}
          <div className="lg:col-span-6">
            <div className="grid grid-cols-3 gap-4 sm:gap-5 items-end">
              <div className="aspect-[3/4] rounded-xl overflow-hidden border border-[#DED9CD] dark:border-[#2E2C28] bg-[#C9B18B] shadow-md translate-y-4">
                <img
                  src="/src/assets/images/cover_paper_sand_1797335526832.jpg"
                  alt="Handmade sand paper notebook cover"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="aspect-[3/4] rounded-xl overflow-hidden border border-[#DED9CD] dark:border-[#2E2C28] bg-[#6F8675] shadow-lg -translate-y-2">
                <img
                  src="/src/assets/images/cover_linen_sage_1797335529120.jpg"
                  alt="Sage woven linen notebook cover"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="aspect-[3/4] rounded-xl overflow-hidden border border-[#DED9CD] dark:border-[#2E2C28] bg-[#2B313B] shadow-md translate-y-6">
                <img
                  src="/src/assets/images/cover_ink_slate_1797335528357.jpg"
                  alt="Archival slate notebook cover"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
