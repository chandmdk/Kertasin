import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, RotateCcw, X } from 'lucide-react';
import type { Translations } from '../i18n/translations';
import {
  BLUEPRINT_LIMITS,
  type CustomizableToolId,
  type NotebookItem,
  type NotebookPage,
  type ToolbarItemConfig,
} from '../types/notebook';

export interface SpecificDeleteSelection {
  strokes: boolean;
  shapes: boolean;
  textBoxes: boolean;
  tapes: boolean;
  stickyNotes: boolean;
  images: boolean;
}

function formatFirestoreDate(val: unknown): string {
  if (!val) return '—';
  let ms = 0;
  if (typeof val === 'number') ms = val;
  else if (val instanceof Date) ms = val.getTime();
  else if (typeof val === 'object') {
    const obj = val as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') ms = obj.toMillis();
    else if (typeof obj.seconds === 'number') ms = obj.seconds * 1000;
  }
  if (!ms) return '—';
  return new Date(ms).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/* 1. Document Info Modal */
export const DocumentInfoModal: React.FC<{
  open: boolean;
  notebook: NotebookItem;
  pages: NotebookPage[];
  t: Translations;
  onClose: () => void;
}> = ({ open, notebook, pages, t, onClose }) => {
  if (!open) return null;

  const bookmarkedCount = pages.filter((p) => p.bookmarked).length;
  const outlineCount = pages.filter((p) => (p.outlineTitle || '').trim().length > 0).length;
  const totals = pages.reduce(
    (acc, p) => {
      acc.strokes += p.strokes.length;
      acc.shapes += p.shapes.length;
      acc.textBoxes += p.textBoxes.length;
      acc.tapes += (p.tapes ?? []).length;
      acc.stickyNotes += (p.stickyNotes ?? []).length;
      acc.images += (p.images ?? []).length;
      return acc;
    },
    { strokes: 0, shapes: 0, textBoxes: 0, tapes: 0, stickyNotes: 0, images: 0 },
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold">{t.documentInfo}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#666258] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          <p className="font-display text-base font-semibold text-[#1E1D1A] dark:text-[#F2EFE9] break-words">
            {notebook.title}
          </p>

          <dl className="divide-y divide-[#EAE6DC] dark:divide-[#2C2A26] text-xs">
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-[#6E6A60] dark:text-[#969186]">{t.docInfoType}</dt>
              <dd className="font-medium">
                {notebook.type === 'pdf' ? t.pdfDocument : t.notebookDocument}
              </dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-[#6E6A60] dark:text-[#969186]">{t.docInfoPages}</dt>
              <dd className="font-mono-num font-semibold">{pages.length}</dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-[#6E6A60] dark:text-[#969186]">{t.docInfoBookmarks}</dt>
              <dd className="font-mono-num font-semibold">{bookmarkedCount}</dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-[#6E6A60] dark:text-[#969186]">{t.docInfoOutlineCount}</dt>
              <dd className="font-mono-num font-semibold">{outlineCount}</dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-[#6E6A60] dark:text-[#969186]">{t.docInfoCreated}</dt>
              <dd className="font-mono-num">{formatFirestoreDate(notebook.createdAt)}</dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-[#6E6A60] dark:text-[#969186]">{t.docInfoUpdated}</dt>
              <dd className="font-mono-num">{formatFirestoreDate(notebook.updatedAt)}</dd>
            </div>
          </dl>

          <div className="pt-2 border-t border-[#EAE6DC] dark:border-[#2C2A26] space-y-2">
            <p className="text-[11px] font-semibold text-[#7A756A] dark:text-[#969186]">
              {t.docInfoAnnotations}
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                [t.lassoFilterHandwriting, totals.strokes],
                [t.lassoFilterShapes, totals.shapes],
                [t.lassoFilterTextBoxes, totals.textBoxes],
                [t.lassoFilterTape, totals.tapes],
                [t.lassoFilterStickyNotes, totals.stickyNotes],
                [t.lassoFilterImages, totals.images],
              ].map(([label, count]) => (
                <div
                  key={String(label)}
                  className="px-3 py-2 rounded-xl bg-[#F5F2EB] dark:bg-[#252420] flex items-center justify-between"
                >
                  <span className="text-[#5A564D] dark:text-[#B5B0A4]">{label}</span>
                  <span className="font-mono-num font-semibold">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 2. Rename Document Modal */
export const RenameDocumentModal: React.FC<{
  open: boolean;
  initialTitle: string;
  t: Translations;
  onClose: () => void;
  onSave: (title: string) => Promise<void>;
}> = ({ open, initialTitle, t, onClose, onSave }) => {
  const [title, setTitle] = useState(initialTitle);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setTitle(initialTitle);
  }, [open, initialTitle]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    try {
      await onSave(trimmed);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-sm rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold">{t.renameDocument}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#666258] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={BLUEPRINT_LIMITS.MAX_TITLE}
          placeholder={t.notebookTitlePlaceholder}
          autoFocus
          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
        />

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl text-xs font-medium text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={!title.trim() || saving}
            className="min-h-[40px] px-4 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold disabled:opacity-45"
          >
            {t.save}
          </button>
        </div>
      </form>
    </div>
  );
};

/* 3. Outline (Daftar Isi) Title Modal */
export const OutlineTitleModal: React.FC<{
  open: boolean;
  pageNumber: number;
  initialOutlineTitle: string;
  t: Translations;
  onClose: () => void;
  onSave: (outlineTitle: string) => Promise<void>;
}> = ({ open, pageNumber, initialOutlineTitle, t, onClose, onSave }) => {
  const [label, setLabel] = useState(initialOutlineTitle);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setLabel(initialOutlineTitle);
  }, [open, initialOutlineTitle]);

  if (!open) return null;

  const submitValue = async (nextVal: string) => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave(nextVal.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitValue(label);
        }}
        className="w-full max-w-sm rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold">
            {initialOutlineTitle ? t.editOutlineEntry : t.addPageToOutline} ({t.pageLabel}{' '}
            {pageNumber})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#666258] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          maxLength={BLUEPRINT_LIMITS.MAX_OUTLINE_TITLE}
          placeholder={t.outlinePlaceholder}
          autoFocus
          className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] text-sm focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
        />

        <div className="flex items-center justify-between gap-2">
          {initialOutlineTitle ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void submitValue('')}
              className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-500/10"
            >
              {t.removeOutlineEntry}
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl text-xs font-medium text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={!label.trim() || saving}
              className="min-h-[40px] px-4 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold disabled:opacity-45"
            >
              {t.save}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

/* 4. Go to Page Modal */
export const GoToPageModal: React.FC<{
  open: boolean;
  currentPageNumber: number;
  totalPages: number;
  t: Translations;
  onClose: () => void;
  onGoToPage: (pageNumber: number) => void;
}> = ({ open, currentPageNumber, totalPages, t, onClose, onGoToPage }) => {
  const [val, setVal] = useState(String(currentPageNumber));

  useEffect(() => {
    if (open) setVal(String(currentPageNumber));
  }, [open, currentPageNumber]);

  if (!open) return null;

  const parsed = Number.parseInt(val, 10);
  const valid = Number.isFinite(parsed) && parsed >= 1 && parsed <= totalPages;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onGoToPage(parsed);
          onClose();
        }}
        className="w-full max-w-xs rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold">{t.goToPage}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#666258] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            type="number"
            min={1}
            max={totalPages}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            placeholder={t.goToPagePlaceholder}
            autoFocus
            className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#DDD8CC] dark:border-[#34322E] bg-[#F6F4EF] dark:bg-[#141413] font-mono-num text-base font-semibold focus:outline-none focus:border-[#1F4E46] dark:focus:border-[#52A696]"
          />
          <span className="font-mono-num text-xs text-[#7A756A] dark:text-[#969186] shrink-0">
            / {totalPages}
          </span>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl text-xs font-medium text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={!valid}
            className="min-h-[40px] px-4 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold disabled:opacity-45"
          >
            {t.goToPage}
          </button>
        </div>
      </form>
    </div>
  );
};

/* 5. Delete Specific Items Modal */
export const DeleteSpecificItemsModal: React.FC<{
  open: boolean;
  page: NotebookPage;
  t: Translations;
  onClose: () => void;
  onConfirmDelete: (sel: SpecificDeleteSelection) => void;
}> = ({ open, page, t, onClose, onConfirmDelete }) => {
  const [sel, setSel] = useState<SpecificDeleteSelection>({
    strokes: false,
    shapes: false,
    textBoxes: false,
    tapes: false,
    stickyNotes: false,
    images: false,
  });

  useEffect(() => {
    if (open) {
      setSel({
        strokes: false,
        shapes: false,
        textBoxes: false,
        tapes: false,
        stickyNotes: false,
        images: false,
      });
    }
  }, [open]);

  if (!open) return null;

  const rows: { key: keyof SpecificDeleteSelection; label: string; count: number }[] = [
    { key: 'strokes', label: t.lassoFilterHandwriting, count: page.strokes.length },
    { key: 'shapes', label: t.lassoFilterShapes, count: page.shapes.length },
    { key: 'textBoxes', label: t.lassoFilterTextBoxes, count: page.textBoxes.length },
    { key: 'tapes', label: t.lassoFilterTape, count: (page.tapes ?? []).length },
    { key: 'stickyNotes', label: t.lassoFilterStickyNotes, count: (page.stickyNotes ?? []).length },
    { key: 'images', label: t.lassoFilterImages, count: (page.images ?? []).length },
  ];

  const anyChecked = Object.values(sel).some(Boolean);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold">{t.deleteSpecificItems}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#666258] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#666258] dark:text-[#A09B90]">{t.deleteSpecificItemsDesc}</p>

        <div className="space-y-1.5">
          {rows.map((r) => (
            <label
              key={r.key}
              className={`min-h-[42px] px-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                sel[r.key]
                  ? 'border-red-500/60 bg-red-500/8'
                  : 'border-[#E6E2D8] dark:border-[#2F2D29] hover:bg-[#F5F2EB] dark:hover:bg-[#252420]'
              } ${r.count === 0 ? 'opacity-45' : ''}`}
            >
              <span className="flex items-center gap-2.5 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={sel[r.key]}
                  disabled={r.count === 0}
                  onChange={() => setSel((s) => ({ ...s, [r.key]: !s[r.key] }))}
                  className="w-4 h-4 accent-red-600 rounded"
                />
                <span>{r.label}</span>
              </span>
              <span className="font-mono-num text-xs text-[#7A756A] dark:text-[#969186]">
                {r.count}
              </span>
            </label>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl text-xs font-medium text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={!anyChecked}
            onClick={() => {
              onConfirmDelete(sel);
              onClose();
            }}
            className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-40"
          >
            {t.deleteSelectedBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

/* 6. Toolbar Customization Modal */
export const ToolbarCustomizationModal: React.FC<{
  open: boolean;
  config: ToolbarItemConfig[];
  t: Translations;
  onChange: (next: ToolbarItemConfig[]) => void;
  onReset: () => void;
  onClose: () => void;
}> = ({ open, config, t, onChange, onReset, onClose }) => {
  if (!open) return null;

  const toolLabels: Record<CustomizableToolId, string> = {
    lasso: t.toolLasso,
    pen: t.toolPen,
    highlighter: t.toolHighlighter,
    eraser: t.toolEraser,
    shape: t.toolShape,
    tape: t.toolTape,
    text: t.toolText,
    sticky: t.toolSticky,
    image: t.toolImage,
    pan: t.toolPan,
    palmRejection: t.palmRejectionOn,
  };

  const moveItem = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= config.length) return;
    const copy = [...config];
    const [picked] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, picked);
    onChange(copy);
  };

  const toggleVisible = (idx: number) => {
    const visibleCount = config.filter((c) => c.visible).length;
    if (config[idx].visible && visibleCount <= 2) return; // keep at least 2 tools visible
    const copy = config.map((item, i) =>
      i === idx ? { ...item, visible: !item.visible } : item,
    );
    onChange(copy);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="w-full max-w-sm max-h-[85vh] flex flex-col rounded-2xl border border-[#DED9CD] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold">{t.toolbarCustomization}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#666258] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825]"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="px-5 pt-3 text-xs text-[#666258] dark:text-[#A09B90]">
          {t.toolbarCustomizationDesc}
        </p>

        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-1.5">
          {config.map((item, idx) => (
            <div
              key={item.id}
              className="min-h-[42px] px-3 rounded-xl border border-[#E6E2D8] dark:border-[#2F2D29] bg-[#F7F4ED] dark:bg-[#242320] flex items-center justify-between gap-2"
            >
              <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={item.visible}
                  onChange={() => toggleVisible(idx)}
                  className="w-4 h-4 accent-[#1F4E46] dark:accent-[#52A696] rounded"
                />
                <span className={item.visible ? '' : 'opacity-50 line-through'}>
                  {toolLabels[item.id]}
                </span>
              </label>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, -1)}
                  className="p-1.5 rounded-lg text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#E7E2D7] dark:hover:bg-[#312F2B] disabled:opacity-25"
                  aria-label="Move up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === config.length - 1}
                  onClick={() => moveItem(idx, 1)}
                  className="p-1.5 rounded-lg text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#E7E2D7] dark:hover:bg-[#312F2B] disabled:opacity-25"
                  aria-label="Move down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-[#EAE6DC] dark:border-[#2C2A26] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onReset}
            className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#5A564D] dark:text-[#B5B0A4] hover:bg-[#EFEBE2] dark:hover:bg-[#2A2825] inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.resetDefault}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 rounded-xl bg-[#1F4E46] dark:bg-[#52A696] text-[#F6F4EF] dark:text-[#121917] text-xs font-semibold"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
