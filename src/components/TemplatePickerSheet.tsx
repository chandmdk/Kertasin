import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { PaperColor, PaperTemplate } from '../types/notebook';
import type { Translations } from '../i18n/translations';

interface Props {
  open: boolean;
  mode: 'change' | 'add';
  initialTemplate: PaperTemplate;
  initialPaperColor: PaperColor;
  t: Translations;
  onClose: () => void;
  onApply: (template: PaperTemplate, paperColor: PaperColor) => void;
}

const TEMPLATES: PaperTemplate[] = [
  'blank',
  'ruled-wide',
  'ruled-narrow',
  'grid',
  'dotted',
  'cornell',
  'planner',
  'music',
];

const COLORS: { id: PaperColor; swatch: string; border: string }[] = [
  { id: 'warm', swatch: '#FBF8F1', border: '#DED7C8' },
  { id: 'white', swatch: '#FFFFFF', border: '#D7DCE2' },
  { id: 'dark', swatch: '#1C1B19', border: '#3C3934' },
];

export const TemplatePickerSheet: React.FC<Props> = ({
  open,
  mode,
  initialTemplate,
  initialPaperColor,
  t,
  onClose,
  onApply,
}) => {
  const [template, setTemplate] = useState<PaperTemplate>(initialTemplate);
  const [paperColor, setPaperColor] = useState<PaperColor>(initialPaperColor);

  useEffect(() => {
    if (open) {
      setTemplate(initialTemplate);
      setPaperColor(initialPaperColor);
    }
  }, [open, initialTemplate, initialPaperColor]);

  if (!open) return null;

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
            {mode === 'add' ? t.addPage : t.changeTemplate}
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

        <div className="p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-[#5A564D] dark:text-[#ABA59A] mb-2">
              {t.paperColorLabel}
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setPaperColor(c.id)}
                  className={`min-h-[44px] px-3 rounded-xl border flex items-center gap-2 text-xs font-medium transition-colors ${
                    paperColor === c.id
                      ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/10 dark:bg-[#52A696]/15 text-[#1E1D1A] dark:text-[#F2EFE9]'
                      : 'border-[#DDD8CC] dark:border-[#34322E] text-[#5A564D] dark:text-[#B5B0A4]'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border shrink-0"
                    style={{ backgroundColor: c.swatch, borderColor: c.border }}
                  />
                  <span className="truncate">{t.paperColors[c.id]}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-[#5A564D] dark:text-[#ABA59A] mb-2">
              {t.templateLabel}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => setTemplate(tpl)}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium transition-colors truncate ${
                    template === tpl
                      ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917]'
                      : 'border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-[#3F3C35] dark:text-[#C4BFB4]'
                  }`}
                >
                  {t.templates[tpl]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 pb-safe border-t border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-end gap-3 bg-[#F9F7F2] dark:bg-[#191816]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#5A564D] dark:text-[#ABA59A] hover:bg-[#ECE8DE] dark:hover:bg-[#2A2825]"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(template, paperColor);
              onClose();
            }}
            className="min-h-[44px] px-5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-sm font-semibold hover:opacity-92"
          >
            {mode === 'add' ? t.addPage : t.save}
          </button>
        </div>
      </div>
    </div>
  );
};
