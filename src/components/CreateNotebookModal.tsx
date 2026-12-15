import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  COVER_PRESETS,
  type CoverPattern,
  type FolderItem,
  type LanguageCode,
  type NotebookItem,
  type PaperColor,
  type PaperTemplate,
} from '../types/notebook';
import type { Translations } from '../i18n/translations';

interface Props {
  open: boolean;
  editingNotebook: NotebookItem | null;
  defaultFolderId: string;
  folders: FolderItem[];
  language: LanguageCode;
  t: Translations;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    folderId: string;
    coverStyle: string;
    coverColor: string;
    coverPattern: CoverPattern;
    defaultTemplate: PaperTemplate;
    defaultPaperColor: PaperColor;
  }) => Promise<void>;
}

const TEMPLATES: PaperTemplate[] = [
  'ruled-wide',
  'ruled-narrow',
  'grid',
  'dotted',
  'blank',
  'cornell',
  'planner',
  'music',
];

const PAPER_COLORS: { id: PaperColor; swatch: string; border: string }[] = [
  { id: 'warm', swatch: '#FBF8F1', border: '#DED7C8' },
  { id: 'white', swatch: '#FFFFFF', border: '#D7DCE2' },
  { id: 'dark', swatch: '#1C1B19', border: '#3C3934' },
];

export const CreateNotebookModal: React.FC<Props> = ({
  open,
  editingNotebook,
  defaultFolderId,
  folders,
  language,
  t,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [folderId, setFolderId] = useState(defaultFolderId);
  const [coverId, setCoverId] = useState('linen-sage');
  const [template, setTemplate] = useState<PaperTemplate>('ruled-wide');
  const [paperColor, setPaperColor] = useState<PaperColor>('warm');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingNotebook) {
      setTitle(editingNotebook.title);
      setFolderId(editingNotebook.folderId);
      setCoverId(editingNotebook.coverStyle || 'linen-sage');
      setTemplate(editingNotebook.defaultTemplate);
      setPaperColor(editingNotebook.defaultPaperColor);
    } else {
      setTitle('');
      setFolderId(defaultFolderId);
      setCoverId('linen-sage');
      setTemplate('ruled-wide');
      setPaperColor('warm');
    }
  }, [open, editingNotebook, defaultFolderId]);

  if (!open) return null;

  const selectedCover = COVER_PRESETS.find((c) => c.id === coverId) || COVER_PRESETS[0];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || (language === 'id' ? 'Catatan Baru' : 'Untitled Notebook');
    setSubmitting(true);
    try {
      await onSubmit({
        title: cleanTitle.slice(0, BLUEPRINT_LIMITS.MAX_TITLE),
        folderId,
        coverStyle: selectedCover.id,
        coverColor: selectedCover.color,
        coverPattern: selectedCover.pattern,
        defaultTemplate: template,
        defaultPaperColor: paperColor,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] overflow-hidden"
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#D7D2C6] dark:bg-[#3A3833] mx-auto mt-3" />

        <div className="px-6 py-4 border-b border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
            {editingNotebook ? t.editNotebook : t.newNotebook}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#666258] dark:text-[#A09B90] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Title & Folder */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5A564D] dark:text-[#ABA59A] mb-1.5">
                {t.notebookTitleLabel}
              </label>
              <input
                type="text"
                value={title}
                maxLength={BLUEPRINT_LIMITS.MAX_TITLE}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.notebookTitlePlaceholder}
                autoFocus
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm text-[#1E1D1A] dark:text-[#F2EFE9] placeholder:text-[#8E897E] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5A564D] dark:text-[#ABA59A] mb-1.5">
                {t.folderLabel}
              </label>
              <select
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm text-[#1E1D1A] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
              >
                <option value="">{t.noFolder}</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Custom Cover Selector */}
          <div>
            <label className="block text-xs font-medium text-[#5A564D] dark:text-[#ABA59A] mb-2.5">
              {t.coverLabel}
            </label>
            <div className="grid grid-cols-4 gap-2.5">
              {COVER_PRESETS.map((preset) => {
                const active = preset.id === coverId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setCoverId(preset.id)}
                    className={`relative aspect-[3/4] rounded-lg overflow-hidden border transition-all text-left ${
                      active
                        ? 'ring-2 ring-[#1F4E46] dark:ring-[#52A696] ring-offset-2 ring-offset-[#FDFCF9] dark:ring-offset-[#1E1D1B] border-transparent'
                        : 'border-black/10 dark:border-white/10 hover:opacity-90'
                    }`}
                    style={{ backgroundColor: preset.color }}
                    title={language === 'id' ? preset.labelId : preset.labelEn}
                  >
                    {preset.imageUrl && (
                      <img
                        src={preset.imageUrl}
                        alt={language === 'id' ? preset.labelId : preset.labelEn}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-y-0 left-0 w-2 bg-black/20" />
                    {active && (
                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#1F4E46] dark:bg-[#52A696] text-white dark:text-[#121917] flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Paper Color Swatches */}
          <div>
            <label className="block text-xs font-medium text-[#5A564D] dark:text-[#ABA59A] mb-2">
              {t.paperColorLabel}
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {PAPER_COLORS.map((pc) => {
                const active = pc.id === paperColor;
                return (
                  <button
                    key={pc.id}
                    type="button"
                    onClick={() => setPaperColor(pc.id)}
                    className={`min-h-[44px] px-3 rounded-xl border flex items-center gap-2.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46]/8 dark:bg-[#52A696]/12 text-[#1E1D1A] dark:text-[#F2EFE9]'
                        : 'border-[#DDD8CC] dark:border-[#34322E] text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#F3EFE6] dark:hover:bg-[#262522]'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full border shrink-0"
                      style={{ backgroundColor: pc.swatch, borderColor: pc.border }}
                    />
                    <span className="truncate">{t.paperColors[pc.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Paper Template Grid */}
          <div>
            <label className="block text-xs font-medium text-[#5A564D] dark:text-[#ABA59A] mb-2">
              {t.templateLabel}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {TEMPLATES.map((tpl) => {
                const active = tpl === template;
                return (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => setTemplate(tpl)}
                    className={`min-h-[44px] px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap truncate ${
                      active
                        ? 'border-[#1F4E46] dark:border-[#52A696] bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917]'
                        : 'border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-[#3F3C35] dark:text-[#C4BFB4] hover:border-[#BDB6A8] dark:hover:border-[#494640]'
                    }`}
                  >
                    {t.templates[tpl]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 pb-safe border-t border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-end gap-3 bg-[#F9F7F2] dark:bg-[#191816]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#5A564D] dark:text-[#ABA59A] hover:bg-[#ECE8DE] dark:hover:bg-[#2A2825] transition-colors"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] px-5 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-sm font-semibold hover:opacity-92 disabled:opacity-60 transition-opacity"
          >
            {editingNotebook ? t.save : t.create}
          </button>
        </div>
      </form>
    </div>
  );
};
