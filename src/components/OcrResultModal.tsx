import React, { useState } from 'react';
import { Check, Copy, Loader2, Type, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';

interface Props {
  open: boolean;
  loading: boolean;
  text: string;
  error: string;
  t: Translations;
  onClose: () => void;
  onInsertTextBox: (text: string) => void;
}

export const OcrResultModal: React.FC<Props> = ({
  open,
  loading,
  text,
  error,
  t,
  onClose,
  onInsertTextBox,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#D7D2C6] dark:bg-[#3A3833] mx-auto mt-3" />
        <div className="px-6 py-4 border-b border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
            {t.ocrTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#666258] dark:text-[#A09B90] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-sm text-[#666258] dark:text-[#A09B90]">
              <Loader2 className="w-6 h-6 animate-spin text-[#1F4E46] dark:text-[#52A696]" />
              <span>{t.ocrProcessing}</span>
            </div>
          ) : error ? (
            <p className="py-4 text-sm text-red-700 dark:text-red-400">{error}</p>
          ) : !text ? (
            <p className="py-6 text-sm text-[#666258] dark:text-[#A09B90] text-center">
              {t.ocrEmpty}
            </p>
          ) : (
            <div className="space-y-3">
              <div className="max-h-64 overflow-y-auto rounded-xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#F6F4EF] dark:bg-[#141413] p-4 text-sm leading-relaxed whitespace-pre-wrap text-[#1E1D1A] dark:text-[#F2EFE9]">
                {text}
              </div>
              <p className="text-xs text-[#6E6A60] dark:text-[#9C978C]">{t.ocrSavedIndex}</p>
            </div>
          )}
        </div>

        {!loading && text && (
          <div className="px-6 py-4 pb-safe border-t border-[#EAE6DC] dark:border-[#2C2A26] flex flex-wrap items-center justify-end gap-2.5 bg-[#F9F7F2] dark:bg-[#191816]">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] px-4 rounded-xl border border-[#D8D2C5] dark:border-[#34322E] text-sm font-medium text-[#1E1D1A] dark:text-[#F2EFE9] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825] inline-flex items-center gap-2"
            >
              {copied ? <Check className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696]" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? t.ocrCopied : t.ocrCopy}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onInsertTextBox(text);
                onClose();
              }}
              className="min-h-[44px] px-5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-sm font-semibold hover:opacity-92 inline-flex items-center gap-2"
            >
              <Type className="w-4 h-4" />
              <span>{t.ocrInsertTextBox}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
