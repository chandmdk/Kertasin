import React, { useState } from 'react';
import { MoreHorizontal, Star, Edit3, Trash2, FileText, Share2, Link2 } from 'lucide-react';
import { COVER_PRESETS, type NotebookItem } from '../types/notebook';
import type { Translations } from '../i18n/translations';

interface Props {
  notebook: NotebookItem;
  t: Translations;
  onOpen: (notebook: NotebookItem) => void;
  onToggleFavorite: (notebook: NotebookItem) => void;
  onEdit: (notebook: NotebookItem) => void;
  onShare?: (notebook: NotebookItem) => void;
  onDelete: (notebook: NotebookItem) => void;
}

export const NotebookCoverCard: React.FC<Props> = ({
  notebook,
  t,
  onOpen,
  onToggleFavorite,
  onEdit,
  onShare,
  onDelete,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const preset = COVER_PRESETS.find((c) => c.id === notebook.coverStyle);
  const showPhoto = preset?.imageUrl && !imgFailed;
  const textColor = preset?.textColor || '#F6F4EF';

  const renderPatternOverlay = () => {
    if (notebook.coverPattern === 'grid') {
      return (
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
      );
    }
    if (notebook.coverPattern === 'lines') {
      return (
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: 'linear-gradient(to bottom, currentColor 1px, transparent 1px)',
            backgroundSize: '100% 18px',
          }}
        />
      );
    }
    if (notebook.coverPattern === 'dots') {
      return (
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(currentColor 1.2px, transparent 1.2px)',
            backgroundSize: '16px 16px',
          }}
        />
      );
    }
    if (notebook.coverPattern === 'linen') {
      return (
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, currentColor 0, currentColor 1px, transparent 0, transparent 50%)',
            backgroundSize: '8px 8px',
          }}
        />
      );
    }
    return null;
  };

  return (
    <div className="group relative flex flex-col">
      {/* Tactile Notebook Cover */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen(notebook)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(notebook);
          }
        }}
        className="relative aspect-[3/4] w-full rounded-r-xl rounded-l-[4px] overflow-hidden border border-black/10 dark:border-white/10 shadow-sm group-hover:shadow-md group-hover:-translate-y-0.5 transition-all duration-150 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F4E46] dark:focus-visible:outline-[#52A696]"
        style={{ backgroundColor: notebook.coverColor, color: textColor }}
      >
        {showPhoto && (
          <img
            src={preset.imageUrl}
            alt={notebook.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {!showPhoto && renderPatternOverlay()}

        {/* Book Spine Crease */}
        <div className="absolute inset-y-0 left-0 w-3.5 bg-gradient-to-r from-black/25 via-black/10 to-transparent pointer-events-none" />
        <div className="absolute inset-y-0 left-3.5 w-px bg-white/15 pointer-events-none" />

        {/* Subtle bottom scrim when photo is displayed so title stays readable */}
        {showPhoto && (
          <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none" />
        )}

        {/* Top-right favorite action */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(notebook);
          }}
          aria-label={notebook.isFavorite ? t.unfavorite : t.favorite}
          className={`absolute top-2 right-2 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center transition-all ${
            notebook.isFavorite
              ? 'bg-black/35 text-amber-300 opacity-100'
              : 'bg-black/20 text-white/85 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-black/40'
          }`}
        >
          <Star className={`w-4 h-4 ${notebook.isFavorite ? 'fill-current' : ''}`} />
        </button>

        {/* Cover Label Plate */}
        <div className="absolute inset-x-0 bottom-0 p-3.5 pl-5 flex flex-col justify-end">
          {notebook.type === 'pdf' && (
            <div className="flex items-center gap-1 text-[11px] font-medium opacity-85 mb-1 text-white">
              <FileText className="w-3 h-3" />
              <span>{t.pdfDocument}</span>
            </div>
          )}
          <h3
            className={`font-display text-sm sm:text-base font-semibold leading-snug line-clamp-2 ${
              showPhoto ? 'text-[#FAF8F4]' : ''
            }`}
          >
            {notebook.title}
          </h3>
        </div>
      </div>

      {/* Below-cover clean metadata (Zero-Pill Discipline) */}
      <div className="mt-2.5 flex items-start justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => onOpen(notebook)}
            className="block text-left text-sm font-medium text-[#1E1D1A] dark:text-[#F2EFE9] truncate hover:underline max-w-full"
          >
            {notebook.title}
          </button>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6E6A60] dark:text-[#9C978C] font-mono-num">
            <span>{t.pagesCount(notebook.pageCount || 1)}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate font-sans">
              {notebook.type === 'pdf'
                ? t.pdfDocument
                : t.templates[notebook.defaultTemplate] || notebook.defaultTemplate}
            </span>
            {notebook.linkAccess && notebook.linkAccess !== 'off' && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  title={t.sharedLabel}
                  className="inline-flex items-center gap-0.5 text-[#1F4E46] dark:text-[#78C7B8] shrink-0"
                >
                  <Link2 className="w-3 h-3" />
                </span>
              </>
            )}
          </div>
        </div>

        {/* Overflow menu button */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={t.editNotebook}
            className="min-h-[36px] min-w-[36px] -mr-1.5 flex items-center justify-center rounded-lg text-[#6E6A60] dark:text-[#9C978C] hover:bg-[#E9E4DA] dark:hover:bg-[#262522] transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-20"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 bottom-10 z-30 w-44 rounded-xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-lg py-1.5 text-sm">
                {onShare && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onShare(notebook);
                    }}
                    className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-[#1E1D1A] dark:text-[#F2EFE9] hover:bg-[#F2EFE7] dark:hover:bg-[#2A2825]"
                  >
                    <Share2 className="w-4 h-4 text-[#1F4E46] dark:text-[#52A696]" />
                    <span className="truncate">{t.shareAndCollaborate}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(notebook);
                  }}
                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-[#1E1D1A] dark:text-[#F2EFE9] hover:bg-[#F2EFE7] dark:hover:bg-[#2A2825]"
                >
                  <Edit3 className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
                  <span className="truncate">{t.editNotebook}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleFavorite(notebook);
                  }}
                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-[#1E1D1A] dark:text-[#F2EFE9] hover:bg-[#F2EFE7] dark:hover:bg-[#2A2825]"
                >
                  <Star className="w-4 h-4 text-[#666258] dark:text-[#A09B90]" />
                  <span className="truncate">
                    {notebook.isFavorite ? t.unfavorite : t.favorite}
                  </span>
                </button>
                <div className="my-1 border-t border-[#EAE6DC] dark:border-[#2E2C28]" />
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(notebook);
                  }}
                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="w-4 h-4" />
                  <span className="truncate">{t.delete}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
